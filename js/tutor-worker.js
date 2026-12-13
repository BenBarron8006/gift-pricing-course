// Runs the local tutor model (WebLLM on WebGPU) off the main thread.
import { WebWorkerMLCEngineHandler } from "../vendor/web-llm.mjs";

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg) => handler.onmessage(msg);
