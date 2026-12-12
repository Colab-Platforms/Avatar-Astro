// Minimal public-blog API on :5300 for browser testing. Only the public blog router, no auth/mongo/payments. DB = staging (guarded by wrapper).
import express from "express";
import { createBlogPublicRouter } from "./src/modules/blog/blog.public.route.ts";
const host = /@([^/:?]+)/.exec(process.env.DATABASE_URL ?? "")?.[1] ?? "";
if (!host.includes(process.env.BLOG_TEST_EXPECT_ENDPOINT ?? "__none__")) throw new Error("wrong endpoint");
const app = express();
app.use((_req, res, next) => { res.setHeader("Access-Control-Allow-Origin", "*"); next(); });
app.use("/api/blog", createBlogPublicRouter());
app.listen(5300, "127.0.0.1", () => console.log("blog harness on 5300, db host", host));
