'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { getInitials, cn } from '@/lib/utils';
import {
  User,
  Trash2,
  Mail,
  Phone,
  Building,
  Briefcase,
  Lock,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Hash,
  Bell,
  Sliders,
  Smartphone,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { NotificationSettingsModal } from '@/components/notifications/NotificationSettingsModal';
import { ProfileForgotPasswordModal } from '@/components/auth/ProfileForgotPasswordModal';

export default function ProfilePage() {
  const { user, isAdmin, refreshUser, setUser } = useAuth();
  const { success, error: toastError } = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [userCodePrefix, setUserCodePrefix] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefix, setSavingPrefix] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [isNotifSettingsOpen, setIsNotifSettingsOpen] = useState(false);
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [recentNotifications, setRecentNotifications] = useState<any[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(true);

  useEffect(() => {
    let active = true;
    api.notifications
      .list({ limit: 2 })
      .then((res) => {
        if (active) setRecentNotifications((res.notifications || []).slice(0, 2));
      })
      .catch(() => { })
      .finally(() => {
        if (active) setLoadingNotifications(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setDepartment(user.department || '');
      setJobTitle(user.jobTitle || '');
      setAvatarUrl(user.avatarUrl || '');
      setUserCodePrefix(user.userCodePrefix || (user.fullName ? user.fullName.trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') : ''));
    }
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone ? phone.trim().replace(/\D/g, '') : '';
    if (cleanPhone && cleanPhone.length !== 10) {
      toastError('Phone number must be exactly 10 digits.');
      return;
    }

    try {
      setSavingProfile(true);
      const res = await api.users.updateProfile({
        fullName,
        phone: cleanPhone || null,
        ...(isAdmin && { department, jobTitle }),
        avatarUrl: avatarUrl || null,
      });
      if (res?.user) {
        setUser((prev) => {
          const merged = prev ? { ...prev, ...res.user } : res.user;
          if (typeof window !== 'undefined') {
            localStorage.setItem('hros_cached_user', JSON.stringify(merged));
          }
          return merged;
        });
      }
      refreshUser().catch(() => {});
      success('Personal details updated successfully!');
    } catch (err: any) {
      toastError(err.message || 'Failed to update personal details');
    } finally {
      setSavingProfile(false);
    }
  };

  const isPrefixLocked = Boolean(user?.userCode && user?.userCodePrefix);

  const handleRemoveAvatar = async () => {
    try {
      setSavingProfile(true);
      await api.users.updateProfile({ avatarUrl: null });
      setAvatarUrl('');
      await refreshUser();
      success('Profile photo removed.');
    } catch (err: any) {
      toastError(err.message || 'Failed to remove profile photo');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateUserCodePrefix = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPrefixLocked) {
      toastError('Team User Code prefix is permanently locked and cannot be changed.');
      return;
    }
    const cleaned = userCodePrefix ? userCodePrefix.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
    if (cleaned.length < 2 || cleaned.length > 10) {
      toastError('Team User Code prefix must be between 2 and 10 alphanumeric characters.');
      return;
    }
    try {
      setSavingPrefix(true);
      const res = await api.users.updateProfile({
        userCodePrefix: cleaned,
      });
      if (res?.user?.userCodePrefix !== undefined) {
        setUserCodePrefix(res.user.userCodePrefix || '');
      }
      await refreshUser();
      success(`Team User Code prefix "${cleaned}" saved and permanently locked! Admin code is ${res?.user?.userCode || `${cleaned}-001`}.`);
    } catch (err: any) {
      toastError(err.message || 'Failed to update user code prefix');
    } finally {
      setSavingPrefix(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingAvatar(true);
      const res = await api.uploads.upload(file, 'PROFILE', user?.id);
      setAvatarUrl(res.attachment.fileUrl);
      await api.users.updateProfile({ avatarUrl: res.attachment.fileUrl });
      await refreshUser();
      success('Profile photo updated!');
    } catch (err: any) {
      toastError(err.message || 'Failed to upload photo');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toastError('New passwords do not match');
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/\d/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      toastError('New password must be at least 8 characters and include 1 capital letter, 1 number, and 1 special character');
      return;
    }

    try {
      setSavingPassword(true);
      await api.auth.changePassword({
        currentPassword,
        newPassword,
      });
      success('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refreshUser();
    } catch (err: any) {
      toastError(err.message || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
          <User className="w-6 h-6 text-brand-400" />
          Account Profile & Settings
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Manage your personal information, credentials, and notification settings
        </p>
      </div>



      {/* Profile Photo & Summary Card */}
      <Card className="flex flex-col items-center justify-center text-center gap-4 p-6">
        <div className="relative group">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={fullName}
              className="w-24 h-24 rounded-2xl object-cover border-2 border-slate-700 shadow-xl"
            />
          ) : (
            <div className="w-24 h-24 rounded-2xl bg-brand-600 flex items-center justify-center font-bold text-2xl text-brand-text shadow-xl border border-brand-500/30">
              {getInitials(fullName || 'HR')}
            </div>
          )}

          <label
            htmlFor="avatar-upload"
            className="absolute inset-0 bg-slate-950/70 rounded-2xl opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white cursor-pointer transition text-xs font-semibold gap-1"
          >
            <Camera className="w-5 h-5" />
            <span>Change</span>
          </label>
          <input
            id="avatar-upload"
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
            className="hidden"
          />
        </div>

        {avatarUrl && (
          <button
            type="button"
            disabled={savingProfile}
            onClick={handleRemoveAvatar}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove Photo</span>
          </button>
        )}

        <div className="text-center space-y-1">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <h3 className="text-lg font-bold text-white">{fullName}</h3>
            {user?.userCode && !user?.isSuperAdmin && (
              <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-md bg-brand-500/10 dark:bg-brand-500/20 text-brand-600 dark:text-brand-300 border border-brand-500/30 select-all">
                {user.userCode}
              </span>
            )}
            {user?.isSuperAdmin ? (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                Master Admin
              </span>
            ) : (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-950 text-brand-300 border border-brand-800">
                {user?.role}
              </span>
            )}
            {user?.isSupervisor && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                {user.department ? `${user.department} Supervisor` : 'Supervisor'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">{user?.email}</p>
          <p className="text-xs text-slate-400">
            {department && `${department} • `}
            {jobTitle && jobTitle !== 'Team Member' ? jobTitle : (user?.role === 'ADMIN' ? 'Admin' : 'User')}
          </p>
          {user?.departmentSupervisor && user.departmentSupervisor.id !== user.id && (
            <p className="text-xs text-[#1E4D7B] dark:text-slate-300 mt-1 flex flex-wrap items-center gap-1.5">
              <span>Department Supervisor:</span>
              <span className="font-semibold text-[#021024] dark:text-white">{user.departmentSupervisor.fullName}</span>
              {user.departmentSupervisor.userCode && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-brand-500/15 text-[#052659] dark:text-brand-300 border border-brand-500/30">
                  {user.departmentSupervisor.userCode}
                </span>
              )}
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
                Supervisor
              </span>
            </p>
          )}
        </div>
      </Card>

      {/* Multi-Column Responsive Grid to Maximize Side Space */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
        {/* Left Column (2 Cols): Personal Information & Appearance */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Card 1: Personal Information */}
          <Card className="space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <User className="w-4 h-4 text-brand-400" />
              Personal Information
            </h3>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  icon={<User className="w-4 h-4" />}
                />

                <Input
                  label="Work Email"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  icon={<Mail className="w-4 h-4" />}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Phone Number"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  icon={<Phone className="w-4 h-4" />}
                  labelRight={
                    phone ? (
                      <span className={cn('text-xs font-semibold', phone.length === 10 ? 'text-emerald-500' : 'text-amber-500')}>
                        {phone.length}/10 digits
                      </span>
                    ) : undefined
                  }
                  helperText={phone && phone.length < 10 ? `${10 - phone.length} more digit${10 - phone.length > 1 ? 's' : ''} required` : undefined}
                />

                <Input
                  label={isAdmin ? 'Department' : 'Department'}
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  disabled={!isAdmin}
                  icon={<Building className="w-4 h-4" />}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={isAdmin ? 'Role / Title' : 'Role / Title'}
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  disabled={!isAdmin}
                  icon={<Briefcase className="w-4 h-4" />}
                />

                <Input
                  label="System Role"
                  value={user?.role === 'ADMIN' ? 'Administrator (Sub Admin)' : 'Employee (USER)'}
                  disabled
                  readOnly
                  icon={<Lock className="w-4 h-4" />}
                />
              </div>


              <div className="flex justify-end pt-2">
                <Button type="submit" variant="primary" isLoading={savingProfile}>
                  Save Personal Information
                </Button>
              </div>
            </form>
          </Card>

          {/* Card 2: Team User Code Configuration (Admin Only) */}
          {user?.role === 'ADMIN' && !user?.isSuperAdmin && (
            <Card className="flex-1 flex flex-col space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <Hash className="w-4 h-4 text-brand-400" />
                      Team User Code
                    </h3>
                    {isPrefixLocked ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <Lock className="w-2.5 h-2.5" />
                        Locked & Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Not Saved Yet
                      </span>
                    )}
                  </div>
                </div>
                <div className="shrink-0 space-y-1.5 sm:text-right">
                  <span className="text-[10px] font-bold text-[#1E4D7B] dark:text-slate-400 uppercase tracking-wider block">Live Code Preview</span>
                  <div className="flex flex-col sm:items-end gap-1.5">
                    <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-brand-500/15 text-brand-700 dark:text-brand-300 border border-brand-500/30 select-all shadow-xs">
                      Admin: {(userCodePrefix || 'NAME').toUpperCase()}-001
                    </span>
                    <span className="font-mono text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F0F8FF] dark:bg-slate-800 text-[#052659] dark:text-slate-200 border border-[#C1E8FF] dark:border-slate-700 select-all shadow-xs">
                      Team: {(userCodePrefix || 'NAME').toUpperCase()}-002, -003...
                    </span>
                  </div>
                </div>
              </div>

              <form onSubmit={handleUpdateUserCodePrefix} className="space-y-4">
                <Input
                  label="User Code Prefix"
                  value={userCodePrefix}
                  onChange={(e) => {
                    if (!isPrefixLocked) {
                      setUserCodePrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    }
                  }}
                  disabled={isPrefixLocked}
                  readOnly={isPrefixLocked}
                  placeholder="e.g. KAPIL"
                  icon={isPrefixLocked ? <Lock className="w-4 h-4 text-emerald-400" /> : <Hash className="w-4 h-4" />}
                />

                {!isPrefixLocked && (
                  <div className="flex justify-end pt-2">
                    <Button type="submit" variant="primary" isLoading={savingPrefix}>
                      Save & Lock Team User Code
                    </Button>
                  </div>
                )}
              </form>

              <div className="flex-1 flex flex-col justify-end pt-1">
                <div className="p-3.5 rounded-xl bg-[#F0F8FF] dark:bg-slate-850/70 border border-[#C1E8FF]/80 dark:border-slate-800 text-xs space-y-1.5">
                  <p className="font-bold text-[#052659] dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>Code Assignment &amp; Lock Policy</span>
                  </p>
                  <p className="text-[11px] text-[#1E4D7B] dark:text-slate-400 leading-relaxed">
                    Every team member invited or approved under your workspace automatically receives a unique sequential employee ID (<span className="font-mono font-semibold text-[#052659] dark:text-slate-200">{(userCodePrefix || 'PREFIX').toUpperCase()}-002, -003...</span>) used across tasks, attendance, and payroll.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* User Panel Only: Notifications & Devices in Left Column so bottom aligns with Security & Password */}
          {!(user?.role === 'ADMIN' && !user?.isSuperAdmin) && (
            <Card className="flex-1 flex flex-col justify-between space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#021024] dark:text-white uppercase tracking-wider">
                      Notifications & Devices
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() => setIsNotifSettingsOpen(true)}
                    className="text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Configure Push & Alerts</span>
                  </Button>
                </div>
              </div>

              <div className="flex-1 min-h-0 flex flex-col justify-center space-y-2">
                {loadingNotifications ? (
                  <div className="flex items-center justify-center py-4 text-xs text-[#475569] dark:text-slate-400">
                    Loading recent notifications...
                  </div>
                ) : recentNotifications.length === 0 ? (
                  <div className="flex items-center justify-center py-4 text-xs text-[#475569] dark:text-slate-400">
                    No recent notifications.
                  </div>
                ) : (
                  recentNotifications.slice(0, 2).map((n) => (
                    <div
                      key={n.id}
                      className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#F0F8FF] dark:bg-slate-850/70 border border-[#C1E8FF]/80 dark:border-slate-800 text-xs"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                            n.isRead ? 'bg-slate-400/50' : 'bg-[#2563EB]'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#021024] dark:text-slate-100 truncate">
                            {n.title || n.message || 'Notification'}
                          </p>
                          {n.title && n.message && (
                            <p className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                              {n.message}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-[#475569] dark:text-slate-400 whitespace-nowrap shrink-0 mt-0.5">
                        {n.createdAt
                          ? new Date(n.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })
                          : ''}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs">
                <span className="text-[#1E4D7B] dark:text-slate-400">
                  Want to review all past alerts and system activities?
                </span>
                <Link
                  href="/notifications"
                  className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 hover:underline transition inline-flex items-center gap-1 shrink-0"
                >
                  <span>View Full Notification History</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>
            </Card>
          )}
        </div>

        {/* Right Column (1 Col): Password & Governance */}
        <div className="lg:col-span-1 flex flex-col">
          {/* Change Password Card */}
          <Card className="flex-1 flex flex-col h-full justify-between space-y-5">
            <form onSubmit={handleChangePassword} className="flex-1 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    <Lock className="w-4 h-4 text-brand-400 shrink-0" />
                    <span>Security &amp; Password</span>
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 whitespace-nowrap shrink-0">
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span>Protected</span>
                  </span>
                </div>

                <Input
                  label="Current Password"
                  labelRight={
                    <button
                      type="button"
                      onClick={() => setIsForgotPasswordOpen(true)}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 hover:underline transition"
                    >
                      Forgot Password?
                    </button>
                  }
                  type={showCurrentPassword ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••••••"
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowCurrentPassword((prev) => !prev)}
                      className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1 rounded-md"
                      title={showCurrentPassword ? 'Hide password' : 'Show password'}
                    >
                      {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />

                <Input
                  label="New Password"
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••••"
                  helperText="Min. 8 chars, 1 capital letter, 1 number & 1 special character"
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1 rounded-md"
                      title={showNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />

                <Input
                  label="Confirm New Password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="text-slate-400 hover:text-slate-200 transition focus:outline-none p-1 rounded-md"
                      title={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                />

                {/* Live Password Strength Indicator */}
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 space-y-2.5 text-xs">
                  {(() => {
                    const checks = [
                      { label: '8+ chars', ok: newPassword.length >= 8 },
                      { label: 'Upper & lower', ok: /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword) },
                      { label: 'Number', ok: /\d/.test(newPassword) },
                      { label: 'Symbol', ok: /[^A-Za-z0-9]/.test(newPassword) },
                    ];
                    const score = checks.filter((c) => c.ok).length;
                    const strengthLabel = !newPassword
                      ? 'Not entered'
                      : score <= 1
                        ? 'Weak'
                        : score === 2
                          ? 'Fair'
                          : score === 3
                            ? 'Good'
                            : 'Strong';
                    const barColor =
                      score <= 1
                        ? 'bg-[#EF4444]'
                        : score === 2
                          ? 'bg-[#F59E0B]'
                          : score === 3
                            ? 'bg-[#2563EB]'
                            : 'bg-[#10B981]';
                    return (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#021024] dark:text-white">Password Strength</span>
                          <span className="font-semibold text-[11px] text-[#475569] dark:text-slate-300">
                            {strengthLabel}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[1, 2, 3, 4].map((step) => (
                            <div
                              key={step}
                              className={`h-1.5 rounded-full transition-colors ${newPassword && score >= step ? barColor : 'bg-[#CBD5E1] dark:bg-slate-800'
                                }`}
                            />
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[11px]">
                          {checks.map((c) => (
                            <div
                              key={c.label}
                              className={`flex items-center gap-1.5 ${c.ok ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'
                                }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${c.ok ? 'bg-[#10B981]' : 'bg-slate-400/50'
                                  }`}
                              />
                              <span>{c.label}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* Password Change History */}
                <div className="p-3.5 rounded-xl bg-slate-850 border border-slate-800 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#021024] dark:text-white flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-brand-500 dark:text-brand-400" />
                      <span>Password Change History</span>
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#475569] dark:text-slate-400">Times Changed</span>
                      <span className="font-bold text-[#021024] dark:text-slate-200">
                        {user?.passwordChangeCount ?? 0}{' '}
                        {(user?.passwordChangeCount ?? 0) === 1 ? 'time' : 'times'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#475569] dark:text-slate-400">Last Changed On</span>
                      <span className="font-semibold text-[#021024] dark:text-slate-200 text-right">
                        {user?.lastPasswordChangedAt
                          ? new Date(user.lastPasswordChangedAt).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })
                          : 'Never changed'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="space-y-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/80 mt-auto">
                <Button type="submit" variant="secondary" className="w-full py-2.5 font-bold" isLoading={savingPassword}>
                  Update Password
                </Button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setIsForgotPasswordOpen(true)}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 hover:underline transition inline-flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Forgot your password?
                  </button>
                </div>
              </div>
            </form>
          </Card>
        </div>

        {/* Admin Panel Only: Full-Width Bottom Row Real-Time & Push Notifications */}
        {user?.role === 'ADMIN' && !user?.isSuperAdmin && (
        <div className="lg:col-span-3">
          <Card className="flex flex-col justify-between space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Notifications & Devices
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => setIsNotifSettingsOpen(true)}
                  className="text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Configure Push & Alerts</span>
                </Button>
              </div>
            </div>

            {/* Compact Latest 2 Notifications List (stacked one by one) */}
            <div className="space-y-2">
              {loadingNotifications ? (
                <div className="flex items-center justify-center py-4 text-xs text-[#475569] dark:text-slate-400">
                  Loading recent notifications...
                </div>
              ) : recentNotifications.length === 0 ? (
                <div className="flex items-center justify-center py-4 text-xs text-[#475569] dark:text-slate-400">
                  No recent notifications.
                </div>
              ) : (
                recentNotifications.slice(0, 2).map((n) => (
                  <div
                    key={n.id}
                    className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#F0F8FF] dark:bg-slate-850/70 border border-[#C1E8FF]/80 dark:border-slate-800 text-xs"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${n.isRead ? 'bg-slate-400/50' : 'bg-[#2563EB]'
                          }`}
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[#021024] dark:text-slate-100 truncate">
                          {n.title || n.message || 'Notification'}
                        </p>
                        {n.title && n.message && (
                          <p className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                            {n.message}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] text-[#475569] dark:text-slate-400 whitespace-nowrap shrink-0 mt-0.5">
                      {n.createdAt
                        ? new Date(n.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })
                        : ''}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                Want to review all past alerts and system activities?
              </span>
              <Link
                href="/notifications"
                className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 hover:underline transition inline-flex items-center gap-1 shrink-0"
              >
                <span>View Full Notification History</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          </Card>
        </div>
        )}
      </div>

      <NotificationSettingsModal
        isOpen={isNotifSettingsOpen}
        onClose={() => setIsNotifSettingsOpen(false)}
      />

      <ProfileForgotPasswordModal
        isOpen={isForgotPasswordOpen}
        onClose={() => setIsForgotPasswordOpen(false)}
        defaultEmail={user?.email}
      />
    </div>
  );
}
