import { readBody, route } from "@/lib/api";
import { createOrder } from "@/lib/orders";
import { FRONT_DESK } from "@/lib/roles";
import { orderSchema } from "@/lib/schemas";

export const POST = route(
  FRONT_DESK,
  async ({ request, user }) => createOrder(await readBody(request, orderSchema), user.id),
  201,
);
