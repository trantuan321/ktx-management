import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { ErrorBanner, Field, PageHeader } from '../components/ui.jsx';

const EMPTY_FORM = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

export default function ChangePassword() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChange = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  const validate = () => {
    if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
      return 'Vui lòng nhập đầy đủ mật khẩu hiện tại, mật khẩu mới và xác nhận mật khẩu.';
    }
    if (form.newPassword.length < 8) {
      return 'Mật khẩu mới phải có ít nhất 8 ký tự.';
    }
    if (!/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword)) {
      return 'Mật khẩu mới phải bao gồm cả chữ cái và chữ số.';
    }
    if (form.newPassword === form.currentPassword) {
      return 'Mật khẩu mới không được trùng với mật khẩu hiện tại.';
    }
    if (form.newPassword !== form.confirmPassword) {
      return 'Xác nhận mật khẩu không khớp.';
    }
    return '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError('');
    setSaving(true);
    try {
      await api('/auth/change-password', { method: 'POST', body: form });
      toast('Đổi mật khẩu thành công. Vui lòng đăng nhập lại.');
      logout();
      navigate('/login', {
        replace: true,
        state: {
          message:
            'Đổi mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới.',
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={user?.mustChangePassword ? 'Đổi mật khẩu bắt buộc' : 'Đổi mật khẩu'}
        subtitle="Cập nhật mật khẩu đăng nhập của bạn để bảo vệ tài khoản."
      />

      {user?.mustChangePassword ? (
        <div className="alert alert-warning">
          <span className="alert-text">
            Bạn đang sử dụng mật khẩu được cấp lần đầu. Vui lòng đổi mật khẩu trước khi
            tiếp tục sử dụng hệ thống.
          </span>
        </div>
      ) : null}

      <ErrorBanner message={error} />

      <div className="card form-card">
        <div className="card-header">
          <h3 className="card-title">Thông tin mật khẩu</h3>
        </div>
        <div className="card-body">
          <form className="form-stack" onSubmit={handleSubmit}>
            <Field label="Mật khẩu hiện tại" required>
              <input
                className="input"
                type="password"
                value={form.currentPassword}
                onChange={handleChange('currentPassword')}
                autoComplete="current-password"
                autoFocus
              />
            </Field>
            <Field
              label="Mật khẩu mới"
              required
              hint="Tối thiểu 8 ký tự, bao gồm cả chữ cái và chữ số."
            >
              <input
                className="input"
                type="password"
                value={form.newPassword}
                onChange={handleChange('newPassword')}
                autoComplete="new-password"
              />
            </Field>
            <Field label="Xác nhận mật khẩu mới" required>
              <input
                className="input"
                type="password"
                value={form.confirmPassword}
                onChange={handleChange('confirmPassword')}
                autoComplete="new-password"
              />
            </Field>

            <div className="alert alert-info">
              <span className="alert-text">
                Sau khi đổi mật khẩu, tất cả phiên đăng nhập cũ sẽ hết hiệu lực và bạn
                cần đăng nhập lại.
              </span>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Đang cập nhật...' : 'Đổi mật khẩu'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
