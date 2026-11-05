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
  Calendar,
  Gift,
} from 'lucide-react';
import Link from 'next/link';
import { NotificationSettingsModal } from '@/components/notifications/NotificationSettingsModal';
import { ProfileForgotPasswordModal } from '@/components/auth/ProfileForgotPasswordModal';

export default function ProfilePage() {
  const { user, isAdmin, isSuperAdmin, refreshUser } = useAuth();
  const { success, error: toastError } = useToast();

  // Strict employee flag: Only regular employees have birthday tracking
  const isEmployee = Boolean(user && user.role === 'USER' && !isAdmin && !user.isSuperAdmin && !isSuperAdmin);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [userCodePrefix, setUserCodePrefix] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [showBirthdayToTeam, setShowBirthdayToTeam] = useState(true);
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

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhone(user.phone || '');
      setDepartment(user.department || '');
      setJobTitle(user.jobTitle || '');
      setAvatarUrl(user.avatarUrl || '');
      setUserCodePrefix(user.userCodePrefix || (user.fullName ? user.fullName.trim().split(/\s+/)[0].toUpperCase().replace(/[^A-Z0-9]/g, '') : ''));
      if (user.dateOfBirth) {
        const dStr = typeof user.dateOfBirth === 'string'
          ? user.dateOfBirth.split('T')[0]
          : new Date(user.dateOfBirth).toISOString().split('T')[0];
        setDateOfBirth(dStr);
      } else {
        setDateOfBirth('');
      }
      setShowBirthdayToTeam(user.showBirthdayToTeam !== false);
    }
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone ? phone.trim().replace(/\D/g, '') : '';
    if (cleanPhone && cleanPhone.length !== 10) {
      toastError('Phone number must be exactly 10 digits.');
      return;
    }

    if (isEmployee && dateOfBirth) {
      const d = new Date(dateOfBirth);
      if (isNaN(d.getTime())) {
        toastError('Please enter a valid Date of Birth.');
        return;
      }
      if (d > new Date()) {
        toastError('Date of Birth cannot be in the future.');
        return;
      }
    }

    try {
      setSavingProfile(true);
      await api.users.updateProfile({
        fullName,
        phone: cleanPhone || null,
        department,
        jobTitle,
        avatarUrl,
        ...(isEmployee && {
          dateOfBirth: dateOfBirth || null,
          showBirthdayToTeam,
        }),
      });
      await refreshUser();
      success('Personal details updated successfully!');
    } catch (err: any) {
      toastError(err.message || 'Failed to update personal details');
    } finally {
      setSavingProfile(false);
    }
  };

  const isPrefixLocked = Boolean(user?.userCode && user?.userCodePrefix);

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
    if (newPassword.length < 8) {
      toastError('New password must be at least 8 characters');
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

      {/* Profile Completion Prompt Banner if Birthday Missing (Employees Only - Never shown for Admins) */}
      {isEmployee && !user?.dateOfBirth && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-brand-500/10 to-purple-500/15 border border-amber-500/30 flex items-start sm:items-center justify-between gap-4 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0 text-xl shadow-sm">
              🎂
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
                Complete Your Profile: Add Date of Birth
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Save your birthday so your team and company can celebrate with you! Your birth year is kept strictly confidential.
              </p>
            </div>
          </div>
          <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-300 border border-amber-500/30">
            Action Required
          </span>
        </div>
      )}

      {/* Profile Photo & Summary Card */}
      <Card className="flex flex-col sm:flex-row items-center gap-6 p-6">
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

        <div className="text-center sm:text-left space-y-1">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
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
          </div>
          <p className="text-xs text-slate-400">{user?.email}</p>
          <p className="text-xs text-slate-400">
            {department && `${department} • `}
            {jobTitle || 'Team Member'}
          </p>
        </div>
      </Card>

      {/* Multi-Column Responsive Grid to Maximize Side Space */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">
        {/* Left Column (2 Cols): Personal Information & Appearance */}
        <div className="lg:col-span-2 space-y-6">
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
                  label="Work Email (Read Only)"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  icon={<Mail className="w-4 h-4" />}
                  helperText="Managed by workspace administrator"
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
                  label="Department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  icon={<Building className="w-4 h-4" />}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Role / Title"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  icon={<Briefcase className="w-4 h-4" />}
                />
              </div>

              {/* Birthday and Privacy Settings (Employees Only - Completely Hidden for Admin Profile) */}
              {isEmployee && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Date of Birth"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    max={new Date().toISOString().split('T')[0]}
                    icon={<Calendar className="w-4 h-4 text-brand-400" />}
                    helperText={
                      user?.dateOfBirth
                        ? 'Saved on your profile (birth year is never visible to peers)'
                        : 'Required to receive team birthday wishes'
                    }
                  />

                  <div className="flex flex-col justify-center space-y-1.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                      <Gift className="w-3.5 h-3.5 text-purple-400" />
                      Birthday Privacy
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300 select-none">
                      <input
                        type="checkbox"
                        checked={showBirthdayToTeam}
                        onChange={(e) => setShowBirthdayToTeam(e.target.checked)}
                        className="w-4 h-4 rounded text-brand-600 border-slate-300 dark:border-slate-700 focus:ring-brand-500 bg-white dark:bg-slate-950"
                      />
                      <span>Show my birthday celebration on the dashboard</span>
                    </label>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      {showBirthdayToTeam
                        ? 'Teammates see your birthday card (year is always hidden).'
                        : 'Only company administrators can see your birthday.'}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button type="submit" variant="primary" isLoading={savingProfile}>
                  Save Personal Information
                </Button>
              </div>
            </form>
          </Card>

          {/* Card 2: Team User Code Configuration */}
          {user?.role === 'ADMIN' && !user?.isSuperAdmin && (
            <Card className="space-y-4">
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
                  <p className="text-xs text-slate-400 mt-1">
                    {isPrefixLocked
                      ? 'Permanently locked prefix for auto-generating sequential User Codes for your workspace employees.'
                      : 'Set your desired prefix. Once saved, it is permanently locked and cannot be changed.'}
                  </p>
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
                  helperText={
                    isPrefixLocked
                      ? `This prefix is permanently locked. Admin code is ${user?.userCode || `${userCodePrefix}-001`} and team members start from -002.`
                      : `Your Admin code will be ${userCodePrefix ? `${userCodePrefix.toUpperCase()}-001` : '{PREFIX}-001'}, and team members start sequentially from -002, -003.`
                  }
                  icon={isPrefixLocked ? <Lock className="w-4 h-4 text-emerald-400" /> : <Hash className="w-4 h-4" />}
                />

                {isPrefixLocked ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400">
                    <span className="flex items-center gap-2 text-slate-300 font-medium">
                      <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
                      Prefix is permanently locked to maintain employee code sequence integrity.
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 select-all">
                        Admin: {user?.userCode || `${user?.userCodePrefix}-001`}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-end pt-2">
                    <Button type="submit" variant="primary" isLoading={savingPrefix}>
                      Save & Lock Team User Code
                    </Button>
                  </div>
                )}
              </form>
            </Card>
          )}

          {/* Card: Real-Time & Push Notifications */}
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-400 border border-brand-500/20">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Notifications & Devices
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Configure background push notifications, audio alerts, and device delivery preferences.
                  </p>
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

        {/* Right Column (1 Col): Password & Governance */}
        <div className="lg:col-span-1 space-y-6">
          {/* Change Password Card */}
          <Card className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Lock className="w-4 h-4 text-brand-400" />
              Security & Password
            </h3>

            <form onSubmit={handleChangePassword} className="space-y-3.5">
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
                helperText="Min. 8 characters"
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

              <div className="pt-1">
                <Button type="submit" variant="secondary" className="w-full" isLoading={savingPassword}>
                  Update Password
                </Button>
              </div>

              <div className="pt-2 text-center border-t border-slate-200/60 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setIsForgotPasswordOpen(true)}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 hover:underline transition inline-flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Forgot your password?
                </button>
              </div>
            </form>
          </Card>
        </div>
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
