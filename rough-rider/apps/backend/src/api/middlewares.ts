import {
  configureStoreSearch,
  defineMiddlewares,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import { AdminCreateDropSchema, AdminUpdateDropSchema } from "./admin/drops/validators"
import {
  AdminCreateDistributorSchema,
  AdminSetProductDistributorSchema,
  AdminUpdateDistributorSchema,
} from "./admin/distributors/validators"
import {
  AdminCreateSizeChartSchema,
  AdminSetProductSizeChartSchema,
  AdminUpdateSizeChartSchema,
} from "./admin/size-charts/validators"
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
    {
      methods: ["POST"],
      matcher: "/admin/size-charts",
      middlewares: [validateAndTransformBody(AdminCreateSizeChartSchema)],
    },
    {
      methods: ["POST"],
      matcher: "/admin/size-charts/:id",
      middlewares: [validateAndTransformBody(AdminUpdateSizeChartSchema)],
    },
    {
      methods: ["POST"],
      matcher: "/admin/products/:id/size-chart",
      middlewares: [validateAndTransformBody(AdminSetProductSizeChartSchema)],
    },
    {
      methods: ["POST"],
      matcher: "/admin/distributors",
      middlewares: [validateAndTransformBody(AdminCreateDistributorSchema)],
    },
    {
      methods: ["POST"],
      matcher: "/admin/distributors/:id",
      middlewares: [validateAndTransformBody(AdminUpdateDistributorSchema)],
    },
    {
      methods: ["POST"],
      matcher: "/admin/products/:id/distributor",
      middlewares: [validateAndTransformBody(AdminSetProductDistributorSchema)],
    },
    {
      // Distributors sign the exact bytes they send, so keep them for the check.
      methods: ["POST"],
      matcher: "/hooks/distributors/:adapter",
      bodyParser: { preserveRawBody: true },
      middlewares: [rateLimit({ windowMs: 60_000, max: 120 })],
    },
  ],
})
