import { createApp } from "./app.js";
import { configureStartup } from "./config/startup.js";
import { startServer } from "./server.js";

configureStartup();
startServer(createApp());
