import { parentPort, workerData } from "node:worker_threads";
import { evaluate } from "./assess";
try {
  const result = evaluate(workerData.job);
  parentPort?.postMessage(workerData.shadow ? result.summary : result);
} catch {
  parentPort?.postMessage(null);
}
