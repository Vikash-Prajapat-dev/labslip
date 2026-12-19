import type { z } from "zod";
import { barcodeFor, nextAccession } from "./accession";
import { HttpError } from "./api";
import { db } from "./db";
import type { orderSchema } from "./schemas";

/** Creates the patient if new, the order, one sample per tube type and the tests, all or nothing. */
export async function createOrder(input: z.output<typeof orderSchema>, userId: string) {
  return db.$transaction(async (tx) => {
    const panels = await tx.panel.findMany({ where: { id: { in: input.panelIds } }, include: { tests: true } });
    if (panels.length !== input.panelIds.length) {
      throw new HttpError(400, "invalid_input", "A chosen panel does not exist");
    }
    const testIds = [...new Set([...input.testIds, ...panels.flatMap((p) => p.tests.map((t) => t.testId))])];
    const tests = await tx.test.findMany({ where: { id: { in: testIds }, active: true }, orderBy: { code: "asc" } });
    if (tests.length !== testIds.length) {
      throw new HttpError(400, "invalid_input", "A chosen test does not exist or is switched off");
    }

    let patientId = input.patientId;
    if (input.patient) {
      const { consent: _consent, ...data } = input.patient;
      patientId = (await tx.patient.create({ data })).id;
      await tx.auditLog.create({
        data: { actorUserId: userId, action: "patient.consent", entity: "Patient", entityId: patientId },
      });
    } else if (input.age) {
      // A returning patient may give a corrected age.
      await tx.patient.update({ where: { id: patientId }, data: { ...input.age, ageRecordedAt: new Date() } });
    } else {
      await tx.patient.findUniqueOrThrow({ where: { id: patientId } });
    }

    const accessionNo = await nextAccession(tx);
    const order = await tx.order.create({
      data: {
        accessionNo,
        patientId: patientId!,
        referringDoctor: input.referringDoctor,
        priority: input.priority,
        createdById: userId,
      },
    });

    const sampleTypes = [...new Set(tests.map((t) => t.sampleType))].sort();
    for (const [index, sampleType] of sampleTypes.entries()) {
      const sample = await tx.sample.create({
        data: { orderId: order.id, sampleType, barcode: barcodeFor(accessionNo, index + 1) },
      });
      await tx.orderTest.createMany({
        data: tests
          .filter((t) => t.sampleType === sampleType)
          .map((t) => ({ orderId: order.id, testId: t.id, sampleId: sample.id })),
      });
    }
    await tx.auditLog.create({
      data: { actorUserId: userId, action: "order.create", entity: "Order", entityId: order.id },
    });
    return { id: order.id, accessionNo };
  });
}

export function findOrder(id: string) {
  return db.order.findUnique({
    where: { id },
    include: {
      patient: true,
      samples: {
        orderBy: { barcode: "asc" },
        include: { orderTests: { include: { test: true }, orderBy: { test: { name: "asc" } } } },
      },
    },
  });
}
