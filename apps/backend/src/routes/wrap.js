// Express 4 doesn't catch rejected promises from async handlers; wrap routes so errors reach errorHandler.
import { asyncHandler } from '../middleware/asyncHandler.js';

export const wrap = (handlers) => Object.fromEntries(Object.entries(handlers).map(([name, fn]) => [name, asyncHandler(fn)]));
