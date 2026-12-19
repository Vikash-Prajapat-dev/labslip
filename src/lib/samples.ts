import type { Prisma, RejectReason } from "@prisma/client";
import { barcodeFor } from "./accession";
import { HttpError } from "./api";
import { audit } from "./audit";
import { db } from "./db";
import { canMove, orderStatus, type StatusName } from "./workflow";

export type SampleAction = "collect" | "receive" | "reject" | "recollect";

const TARGET: Record<SampleAction, StatusName> = {
  collect: "COLLECTED",
  receive: "RECEIVED",
  reject: "REJECTED",
  recollect: "ORDERED",
};

async function refreshOrderStatus(tx: Prisma.TransactionClient, orderId: string) {
  const tests = await tx.orderTest.findMany({ where: { orderId }, select: { status: true } });
  await tx.order.update({ where: { id: orderId }, data: { status: orderStatus(tests.map((t) => t.status)) } });
}

/** One step of a tube's life. Returns the barcode to carry on with (new after a recollection). */
export async function moveSample(barcode: string, action: SampleAction, userId: string, reason?: RejectReason) {
  return db.$transaction(async (tx) => {
    const found = await tx.sample.findUnique({ where: { barcode }, select: { orderId: true } });
    if (!found) throw new HttpError(404, "not_found", "No sample has that barcode");
    // Two tubes of one order scanned at once must not overwrite each other's order status.
    await tx.$queryRaw`SELECT id FROM "order" WHERE id = ${found.orderId} FOR UPDATE`;

    const sample = await tx.sample.findUniqueOrThrow({
      where: { barcode },
      include: { order: true, orderTests: true },
    });
    const target = TARGET[action];
    const refuse = () =>
      new HttpError(409, "not_allowed", `A ${sample.status.toLowerCase()} sample cannot be marked ${action}`);
    if (!canMove(sample.status, target)) throw refuse();
    // A rejected tube's tests move to a new tube, so no result may hang on to them.
    if (action === "reject" && (await tx.result.count({ where: { orderTest: { sampleId: sample.id } } })) > 0) {
      throw new HttpError(409, "not_allowed", "Results have been entered for this sample. Correct them instead.");
    }

    let next = sample.barcode;
    if (action === "recollect") {
      // The rejected tube stays as it is, for the rejected-sample log. Its tests move to a new one.
      if (sample.orderTests.length === 0) throw refuse();
      const tube = (await tx.sample.count({ where: { orderId: sample.orderId } })) + 1;
      next = barcodeFor(sample.order.accessionNo, tube);
      const replacement = await tx.sample.create({
        data: { orderId: sample.orderId, sampleType: sample.sampleType, barcode: next },
      });
      await tx.orderTest.updateMany({
        where: { sampleId: sample.id },
        data: { sampleId: replacement.id, status: "ORDERED" },
      });
    } else {
      await tx.sample.update({
        where: { id: sample.id },
        data: {
          status: target,
          ...(action === "collect" && { collectedAt: new Date(), collectedById: userId }),
          ...(action === "receive" && { receivedAt: new Date() }),
          ...(action === "reject" && { rejectReason: reason, rejectedAt: new Date() }),
        },
      });
      await tx.orderTest.updateMany({ where: { sampleId: sample.id }, data: { status: target } });
    }

    await refreshOrderStatus(tx, sample.orderId);
    await audit(tx, {
      actorUserId: userId,
      action: `sample.${action}`,
      entity: "Sample",
      entityId: sample.id,
      meta: reason ? { reason } : {},
    });
    return { barcode: next, status: action === "recollect" ? "ORDERED" : target };
  });
}
