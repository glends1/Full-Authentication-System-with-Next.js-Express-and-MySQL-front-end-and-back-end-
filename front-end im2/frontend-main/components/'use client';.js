'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { apiRequest } from '../utils/api';
import { setToken } from '../utils/auth';

export default function AuthCard() {
  const router = useRouter();
  const [mode, setMode] = useState('login'); // login | register | forgot
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [resetStep, setResetStep] = useState(1); // 1 = send email, 2 = reset password

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // ---------------- LOGIN ----------------
      if (mode === 'login') {
        const res = await apiRequest.post('/login', { username, password });
        console.log('Login response:', res.data);
        const token = res.data.token;
        if (!token) throw new Error('No token received');
        console.log('Token:', token);
        setToken(token);
        router.push('/profile');
      }


      // ---------------- REGISTER ----------------
      else if (mode === 'register') {
        await apiRequest.post('/register', { username, password, email });
        setMessage('✅ Registration successful! You can now login.');
        setError('');
      }

      // ---------------- FORGOT PASSWORD ----------------
      else if (mode === 'forgot') {
        if (resetStep === 1) {
          // Step 1: request reset token
          await apiRequest.post('/forgot-password', { email });
          setMessage('✅ Check your email for the reset token.');
          setError('');
          setResetStep(2);
        } else if (resetStep === 2) {
          // Step 2: submit token + new password
          await apiRequest.post('/reset-password', { email, resetToken, password });
          setMessage('✅ Password reset successful! You can now login.');
          setError('');
          setResetStep(1);
          setMode('login');
          setEmail('');
          setPassword('');
          setResetToken('');
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'Something went wrong');
      setMessage('');
    }
  };

  const handleGoogleLogin = () => signIn('google', { callbackUrl: '/profile' });

  return (
    <div className="flex justify-center items-center min-h-screen bg-gradient-to-br from-indigo-50 to-white">
      <div className="w-full max-w-md p-8 bg-white rounded-2xl shadow-lg border border-gray-100">
        <h2 className="text-3xl font-bold text-center mb-6 text-indigo-700">
          {mode === 'login' && 'Welcome Back 👋'}
          {mode === 'register' && 'Create an Account'}
          {mode === 'forgot' && (resetStep === 1 ? 'Forgot Password' : 'Reset Password')}
        </h2>

        {error && <p className="text-red-500 mb-4 text-center">{error}</p>}
        {message && <p className="text-green-600 mb-4 text-center">{message}</p>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* ---------------- LOGIN ---------------- */}
          {mode === 'login' && (
            <>
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="p-3 border rounded focus:ring-2 focus:ring-indigo-500"
                required
              />
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="p-3 border rounded focus:ring-2 focus:ring-indigo-500"
                required
              />
            </>
          )}

          {/* ---------------- REGISTER ---------------- */}
          {mode === 'register' && (
            <>
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="p-3 border rounded focus:ring-2 focus:ring-indigo-500"
                required
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="p-3 border rounded focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="p-3 border rounded focus:ring-2 focus:ring-indigo-500"
                required
              />
            </>
          )}

          {/* ---------------- FORGOT PASSWORD ---------------- */}
          {mode === 'forgot' && resetStep === 1 && (
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="p-3 border rounded focus:ring-2 focus:ring-indigo-500"
              required
            />
          )}
          {mode === 'forgot' && resetStep === 2 && (
            <>
              <input
                type="text"
                placeholder="Reset Token"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="p-3 border rounded focus:ring-2 focus:ring-indigo-500"
                required
              />
              <input
                type="password"
                placeholder="New Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="p-3 border rounded focus:ring-2 focus:ring-indigo-500"
                required
              />
            </>
          )}

          <button
            type="submit"
            className="bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700 transition shadow-md"
          >
            {mode === 'login' && 'Log In'}
            {mode === 'register' && 'Register'}
            {mode === 'forgot' && (resetStep === 1 ? 'Send Reset Email' : 'Reset Password')}
          </button>
        </form>

        {/* ---------------- LOGIN EXTRA OPTIONS ---------------- */}
        {mode === 'login' && (
          <>
            <div className="flex items-center my-6">
              <hr className="flex-grow border-gray-300" />
              <span className="px-3 text-gray-400 text-sm">or</span>
              <hr className="flex-grow border-gray-300" />
            </div>

            <button
              onClick={handleGoogleLogin}
              className="w-full bg-white border py-3 rounded hover:bg-gray-50 flex justify-center items-center gap-2"
            >
              <img src="/google-logo.png" alt="Google" className="w-5 h-5" />
              Continue with Google
            </button>

            <div className="mt-4 flex justify-between text-sm text-gray-600">
              <button onClick={() => { setMode('forgot'); setResetStep(1); }} className="text-indigo-600 hover:underline">
                Forgot password?
              </button>
              <button onClick={() => setMode('register')} className="text-indigo-600 hover:underline font-medium">
                Create account
              </button>
            </div>
          </>
        )}

        {/* ---------------- BACK TO LOGIN ---------------- */}
        {(mode === 'register' || mode === 'forgot') && (
          <p
            className="mt-4 text-center text-sm text-gray-600 cursor-pointer hover:text-indigo-600"
            onClick={() => { setMode('login'); setResetStep(1); }}
          >
            ← Back to Login
          </p>
        )}
      </div>
    </div>
  );
}
