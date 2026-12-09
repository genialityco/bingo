import { config } from "dotenv";
config({ path: `.env.${process.env.NODE_ENV}` });

import "./config/db.js";
import path from "path";
import express from "express";
import morgan from "morgan";
import cors from "cors";
import compression from "compression";

import firebaseRoutes from "./routes/firebase.js";
import bingoRoutes from "./routes/bingo.js";
import bingoTemplateRoutes from "./routes/bingoTemplate.js";
import bingoFigureRoutes from "./routes/bingoFigure.js";
import bingoCardboardRoutes from "./routes/bingoCardboard.js";
import { setupRealtime } from "./realtime/socket.js";

const http = require("http");
const { Server } = require("socket.io");

const isProd = process.env.NODE_ENV === "production";

const app = express();
const server = http.createServer(app);
server.setTimeout(60000);
const io = new Server(server, {
  cors: {
    origin: "*", // Cambia a tu dominio en producción
    methods: ["GET", "POST"],
    credentials: true,
  },
  // Valores por defecto de Socket.IO: las conexiones muertas se liberan en ~45s
  // en lugar de ocupar memoria durante 85s.
  pingInterval: 25000,
  pingTimeout: 20000,
  // Los clientes solo envían mensajes pequeños; limita abusos.
  maxHttpBufferSize: 1e5,
  allowEIO3: true, // Compatibilidad con clientes antiguos
});

// Middlewares
app.use(cors({ origin: "*" }));
app.use(compression());
if (!isProd) app.use(morgan("dev"));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Rutas
app.use(firebaseRoutes);
app.use(bingoRoutes);
app.use(bingoTemplateRoutes);
app.use(bingoFigureRoutes);
app.use(bingoCardboardRoutes);

app.get("/", (req, res) => {
  res.send("API bingo");
});

// Manejo de errores global
app.use((err, req, res, next) => {
  console.error(err.stack || err);

  const statusCode = err.statusCode || 500;
  let message = err.message;

  if (isProd && !err.statusCode) {
    message = "Ocurrió un error en el servidor";
  }

  res.status(statusCode).json({ result: "error", message });
});

// Configuración en producción
if (isProd) {
  app.use(express.static("frontend/dist"));
  app.get("*", (req, res) => {
    res.sendFile(path.resolve("frontend", "dist", "index.html"));
  });
}

setupRealtime(io);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}, ${process.env.NODE_ENV}`);
});
