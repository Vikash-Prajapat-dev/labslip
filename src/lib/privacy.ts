// A patient's rights over their data: a copy of it, and removal of who they are.
import { HttpError } from "./api";
import { audit, auditNow } from "./audit";
import { db } from "./db";

export async function exportPatient(id: string, userId: string) {
  const patient = await db.patient.findUnique({
    where: { id },
    include: {
      orders: {
        orderBy: { createdAt: "asc" },
        include: {
          samples: true,
          reports: { select: { version: true, createdAt: true } },
          orderTests: {
            include: {
              test: { select: { code: true, name: true } },
              results: { orderBy: { version: "asc" } },
            },
          },
        },
      },
    },
  });
  if (!patient) throw new HttpError(404, "not_found", "No such patient");
  await auditNow({ actorUserId: userId, action: "patient.export", entity: "Patient", entityId: id });
  return { exportedAt: new Date().toISOString(), patient };
}

/**
 * "Delete" for a patient: name, phone and address go. Age, sex and results stay, as they no longer
 * say who it was. The nightly job does the same after RETENTION_DAYS (backup/anonymise.sql).
 */
export async function anonymisePatient(id: string, userId: string) {
  return db.$transaction(async (tx) => {
    await tx.patient.update({
      where: { id },
      data: { name: "Anonymised", phone: null, address: null, anonymised: true },
    });
    await audit(tx, { actorUserId: userId, action: "patient.anonymise", entity: "Patient", entityId: id });
    return { id };
  });
}
