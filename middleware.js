import { db } from './db.js';
import { JWT_SECRET } from './config.js';
import { verifyToken } from './auth.js';
import { HttpError, forbidden, unauthorized } from './errors.js';
import { userDTO } from './serializers.js';

const PASSWORD_CHANGE_ALLOWED_PATHS = new Set([
  '/api/auth/me',
  '/api/auth/change-password',
]);

function isPasswordChangeAllowed(req) {
  const pathname = String(req.originalUrl || '').split('?')[0];
  return PASSWORD_CHANGE_ALLOWED_PATHS.has(pathname);
}

/**
 * Xác thực Bearer token và nạp lại người dùng từ CSDL.
 * Gắn req.user (DTO) và req.userRow (bản ghi gốc).
 * Chặn mọi API (trừ đổi mật khẩu) khi tài khoản bắt buộc đổi mật khẩu.
 */
export function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(unauthorized());
  }
  const payload = verifyToken(token, JWT_SECRET);
  if (!payload || !payload.sub) {
    return next(unauthorized('Phiên đăng nhập không hợp lệ hoặc đã hết hạn.'));
  }
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
  if (!row || !row.is_active) {
    return next(unauthorized('Tài khoản không tồn tại hoặc đã bị khóa.'));
  }
  if (Number(payload.tv ?? -1) !== Number(row.token_version ?? 0)) {
    return next(unauthorized('Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.'));
  }
  req.userRow = row;
  req.user = userDTO(row);
  if (row.must_change_password && !isPasswordChangeAllowed(req)) {
    return next(
      new HttpError(403, 'Bạn cần đổi mật khẩu trước khi tiếp tục sử dụng hệ thống.', {
        code: 'PASSWORD_CHANGE_REQUIRED',
      }),
    );
  }
  return next();
}

/**
 * Chỉ cho phép các vai trò được liệt kê truy cập.
 */
export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    return next();
  };
}
