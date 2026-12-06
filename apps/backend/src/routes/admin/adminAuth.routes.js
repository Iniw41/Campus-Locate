// Public admin login, mounted BEFORE the admin guard in routes/index.js.
import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { adminLogin } from '../../controllers/admin/authController.js';
const r = Router();
r.post('/login', asyncHandler(adminLogin));
export default r;
