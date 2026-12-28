import fixture from "./fixtures/synthetic-express-thread.json";
import { parseReplayRun } from "./replayRun";

export const builtInReplayRuns = [parseReplayRun(fixture)];
