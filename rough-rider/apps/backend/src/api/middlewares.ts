import {
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import { AdminCreateDropSchema, AdminUpdateDropSchema } from "./admin/drops/validators"
import { StoreDropInterestSchema } from "./store/drops/validators"
import { rateLimit } from "./utils/rate-limit"

// The product index declares filterable `status` and `sales_channel_ids`, so
// the route narrows it to published products in the key's sales channels.
export default defineMiddlewares({
  routes: [
    {
      methods: ["POST"],
      matcher: "/store/search",
      middlewares: [
        configureStoreSearch({
          allowed_indexes: {
            product: true,
          },
        }),
      ],
    },
    {
      methods: ["POST"],
      matcher: "/store/drops/:handle/interest",
      middlewares: [
        rateLimit({ windowMs: 60_000, max: 10 }),
        validateAndTransformBody(StoreDropInterestSchema),
      ],
    },
    {
      methods: ["POST"],
      matcher: "/admin/drops",
      middlewares: [validateAndTransformBody(AdminCreateDropSchema)],
    },
    {
      methods: ["POST"],
      matcher: "/admin/drops/:id",
      middlewares: [validateAndTransformBody(AdminUpdateDropSchema)],
    },
  ],
})
