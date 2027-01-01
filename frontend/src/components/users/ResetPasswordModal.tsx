import { Key, X, Eye, EyeOff, Mail, Sparkles, Copy, Check } from 'lucide-react';
import type { AppUser } from '../../api/users';

interface ResetPasswordModalProps {
  open: boolean;
  user: AppUser | null;
  newPassword: string;
  setNewPassword: (val: string) => void;
  showPassword: boolean;
  setShowPassword: (show: boolean) => void;
  sendEmailOnReset: boolean;
  setSendEmailOnReset: (send: boolean) => void;
  copiedSuccess: boolean;
  actionLoading: boolean;
  generateRandomPassword: () => string;
  onCopyCredentials: () => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ResetPasswordModal({
  open,
  user,
  newPassword,
  setNewPassword,
  showPassword,
  setShowPassword,
  sendEmailOnReset,
  setSendEmailOnReset,
  copiedSuccess,
  actionLoading,
  generateRandomPassword,
  onCopyCredentials,
  onClose,
  onSubmit,
}: ResetPasswordModalProps) {
  if (!open || !user) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-[#0d111a] rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-100 dark:border-[#283044] p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-[#283044] pb-3">
          <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400">
            <Key className="w-5 h-5" />
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Reset Credentials</h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Resetting password for{' '}
            <strong className="text-gray-800 dark:text-gray-200">
              {user.firstName} {user.lastName}
            </strong>{' '}
            ({user.email}).
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                New Password
              </label>
              <button
                type="button"
                onClick={() => setNewPassword(generateRandomPassword())}
                className="text-[11px] text-amber-600 dark:text-[#eab308] hover:underline font-medium flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" /> Generate New
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pl-3 pr-10 py-2.5 text-sm bg-white dark:bg-[#141b2b] text-gray-900 dark:text-white border border-gray-300 dark:border-[#283044] rounded-xl focus:ring-2 focus:ring-amber-500 outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="p-3.5 bg-gray-50 dark:bg-[#141b2b] rounded-xl border border-gray-200 dark:border-[#283044] text-xs space-y-1 font-mono">
            <div className="text-gray-500 dark:text-gray-400 text-[10px] uppercase font-sans font-bold">
              Shareable Credentials:
            </div>
            <div className="text-gray-800 dark:text-gray-200 font-semibold">User: {user.email}</div>
            <div className="text-gray-800 dark:text-gray-200 font-semibold">
              Username: {user.username}
            </div>
            <div className="text-amber-700 dark:text-[#eab308] font-bold">
              Password: {newPassword}
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 bg-blue-50/70 dark:bg-[#092233] border border-blue-200/80 dark:border-blue-900/50 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={sendEmailOnReset}
              onChange={(e) => setSendEmailOnReset(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-blue-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <div className="flex-1">
              <div className="text-xs font-bold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Email new credentials to {user.email}</span>
              </div>
              <p className="text-[11px] text-blue-700/80 dark:text-blue-300/80 mt-0.5 leading-relaxed">
                Sends an automated security alert containing the new temporary password to the staff
                member.
              </p>
            </div>
          </label>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={onCopyCredentials}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 dark:border-[#283044] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#141b2b] rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              {copiedSuccess ? (
                <Check className="w-4 h-4 text-amber-600 dark:text-[#eab308]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copiedSuccess ? 'Copied!' : 'Copy Credentials'}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-gray-600 dark:text-gray-300 text-xs font-semibold hover:bg-gray-100 dark:hover:bg-[#141b2b] rounded-xl cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={actionLoading}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-sm transition disabled:opacity-50 cursor-pointer"
              >
                {actionLoading ? 'Saving...' : 'Apply Password'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
