import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { User, Palette, Bell, Shield, Moon, Sun, Trash2, Key, Loader, Upload, Building2, Phone, Mail, Plus, Pencil, Check, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.jsx';
import { useNavigate } from 'react-router-dom';
import './DashboardPages.css';

function ToggleRow({ label, checked, onChange }) {
    return (
        <div className="settings-row">
            <span>{label}</span>
            <label className="toggle-switch">
                <input type="checkbox" checked={checked} onChange={onChange} />
                <span className="toggle-slider" />
            </label>
        </div>
    );
}

export default function SettingsPage() {
    const { state, dispatch, addToast, api, logoutUser } = useApp();
    const navigate = useNavigate();
    const user = state.user || {};
    const isRecruiter = user.role === 'recruiter';

    const [savingProfile, setSavingProfile] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [profileForm, setProfileForm] = useState({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        companyName: user.companyName || '',
        avatar: user.avatar || '',
    });
    const [notificationForm, setNotificationForm] = useState(() => ({
        emailNotifications: user.settings?.emailNotifications ?? true,
        weeklyReport: user.settings?.weeklyReport ?? true,
        recruiterNotifications: {
            newApplicationReceived: user.settings?.recruiterNotifications?.newApplicationReceived ?? true,
            applicantPassedInterview: user.settings?.recruiterNotifications?.applicantPassedInterview ?? true,
            applicantCompletedStep: user.settings?.recruiterNotifications?.applicantCompletedStep ?? true,
        },
        applicantNotifications: {
            shortlisted: user.settings?.applicantNotifications?.shortlisted ?? true,
            applicationStatusChange: user.settings?.applicantNotifications?.applicationStatusChange ?? true,
        },
    }));
    const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
    const [skills, setSkills] = useState(() => Array.isArray(user.manualSkills) ? user.manualSkills : []);
    const [skillDraft, setSkillDraft] = useState('');
    const [editingSkillIndex, setEditingSkillIndex] = useState(-1);
    const [editingSkillValue, setEditingSkillValue] = useState('');
    const [savingSkills, setSavingSkills] = useState(false);

    const pageTitle = isRecruiter ? 'Recruiter Settings' : 'Settings';
    const pageSubtitle = isRecruiter
        ? 'Manage your recruiter profile, password, and hiring notifications'
        : 'Manage your account and preferences';

    const avatarPreview = useMemo(() => profileForm.avatar || user.avatar || '', [profileForm.avatar, user.avatar]);

    useEffect(() => {
        setSkills(Array.isArray(user.manualSkills) ? user.manualSkills : []);
    }, [user.manualSkills]);

    const handleThemeToggle = async () => {
        const newTheme = state.theme === 'dark' ? 'light' : 'dark';
        dispatch({ type: 'SET_THEME', payload: newTheme });
        try {
            await api.updateTheme(newTheme);
        } catch {
            addToast('Failed to update theme', 'error');
        }
    };

    const handleProfileField = (field, value) => {
        setProfileForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleAvatarUpload = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            handleProfileField('avatar', String(reader.result || ''));
        };
        reader.readAsDataURL(file);
    };

    const handleSaveProfile = async () => {
        setSavingProfile(true);
        try {
            const payload = {
                name: profileForm.name.trim(),
                email: profileForm.email.trim(),
                phone: profileForm.phone.trim(),
                avatar: profileForm.avatar,
            };

            if (isRecruiter) {
                payload.companyName = profileForm.companyName.trim();
            }

            const data = await api.updateProfile(payload);
            if (data.success) {
                dispatch({ type: 'UPDATE_USER', payload: data.user });
                addToast('Profile updated', 'success');
            }
        } catch (err) {
            addToast(err.message || 'Failed to update profile', 'error');
        } finally {
            setSavingProfile(false);
        }
    };

    const normalizeSkill = (value) => String(value || '').trim().replace(/\s+/g, ' ');

    const persistSkills = async (nextSkills, successMessage) => {
        setSavingSkills(true);
        try {
            const data = await api.updateProfile({ manualSkills: nextSkills });
            if (data.success) {
                const savedSkills = Array.isArray(data.user?.manualSkills) ? data.user.manualSkills : nextSkills;
                setSkills(savedSkills);
                dispatch({ type: 'UPDATE_USER', payload: data.user });
                addToast(successMessage, 'success');
            }
        } catch (err) {
            addToast(err.message || 'Failed to update skills', 'error');
        } finally {
            setSavingSkills(false);
        }
    };

    const handleAddSkill = async () => {
        const nextSkill = normalizeSkill(skillDraft);
        if (!nextSkill) {
            addToast('Skill cannot be empty', 'error');
            return;
        }
        if (skills.some((skill) => skill.toLowerCase() === nextSkill.toLowerCase())) {
            addToast('Duplicate skills are not allowed', 'error');
            return;
        }

        const nextSkills = [...skills, nextSkill];
        await persistSkills(nextSkills, 'Skill added');
        setSkillDraft('');
    };

    const handleStartEditSkill = (index) => {
        setEditingSkillIndex(index);
        setEditingSkillValue(skills[index] || '');
    };

    const handleSaveSkillEdit = async () => {
        const nextSkill = normalizeSkill(editingSkillValue);
        if (!nextSkill) {
            addToast('Skill cannot be empty', 'error');
            return;
        }
        if (skills.some((skill, index) => index !== editingSkillIndex && skill.toLowerCase() === nextSkill.toLowerCase())) {
            addToast('Duplicate skills are not allowed', 'error');
            return;
        }

        const nextSkills = skills.map((skill, index) => index === editingSkillIndex ? nextSkill : skill);
        await persistSkills(nextSkills, 'Skill updated');
        setEditingSkillIndex(-1);
        setEditingSkillValue('');
    };

    const handleDeleteSkill = async (indexToDelete) => {
        const nextSkills = skills.filter((_, index) => index !== indexToDelete);
        await persistSkills(nextSkills, 'Skill removed');
        if (editingSkillIndex === indexToDelete) {
            setEditingSkillIndex(-1);
            setEditingSkillValue('');
        }
    };

    const handleNotificationToggle = (group, key) => {
        setNotificationForm((prev) => {
            if (group === 'root') {
                return { ...prev, [key]: !prev[key] };
            }
            return {
                ...prev,
                [group]: {
                    ...prev[group],
                    [key]: !prev[group][key],
                },
            };
        });
    };

    const handleSaveNotifications = async () => {
        try {
            const payload = {
                emailNotifications: notificationForm.emailNotifications,
                weeklyReport: notificationForm.weeklyReport,
            };

            if (isRecruiter) {
                payload.recruiterNotifications = notificationForm.recruiterNotifications;
            } else {
                payload.applicantNotifications = notificationForm.applicantNotifications;
            }

            await api.updateNotifications(payload);
            dispatch({
                type: 'UPDATE_USER',
                payload: {
                    settings: {
                        ...user.settings,
                        ...payload,
                    },
                },
            });
            addToast('Notification preferences saved', 'success');
        } catch (err) {
            addToast(err.message || 'Failed to update notifications', 'error');
        }
    };

    const handlePasswordChange = async () => {
        if (!passwordForm.current || !passwordForm.next || !passwordForm.confirm) {
            addToast('Fill in all password fields', 'error');
            return;
        }
        if (passwordForm.next !== passwordForm.confirm) {
            addToast('New passwords do not match', 'error');
            return;
        }
        if (passwordForm.next.length < 6) {
            addToast('New password must be at least 6 characters', 'error');
            return;
        }

        setSavingPassword(true);
        try {
            await api.changePassword(passwordForm.current, passwordForm.next);
            setPasswordForm({ current: '', next: '', confirm: '' });
            addToast('Password changed successfully', 'success');
        } catch (err) {
            addToast(err.message || 'Failed to change password', 'error');
        } finally {
            setSavingPassword(false);
        }
    };

    const handleDeleteAccount = async () => {
        if (!window.confirm('Delete your account permanently? This cannot be undone.')) return;
        try {
            await api.deleteAccount();
            dispatch({ type: 'LOGOUT' });
            navigate('/');
            addToast('Account deleted', 'info');
        } catch {
            addToast('Failed to delete account', 'error');
        }
    };

    return (
        <div className="page-settings">
            <motion.div className="page-header" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
                <h1 className="page-title">{pageTitle}</h1>
                <p className="page-subtitle">{pageSubtitle}</p>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                <div className="settings-card-header">
                    <User size={20} />
                    <h3>{isRecruiter ? 'Recruiter Profile' : 'Profile'}</h3>
                </div>
                <div className="settings-card-body" style={{ display: 'grid', gap: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                        <div className="avatar" style={{ width: 72, height: 72, fontSize: '1.5rem' }}>
                            {avatarPreview ? <img src={avatarPreview} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : (profileForm.name?.charAt(0)?.toUpperCase() || '?')}
                        </div>
                        <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
                            <Upload size={16} /> Upload Photo
                            <input type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: 'none' }} />
                        </label>
                    </div>

                    <div className="form-grid">
                        <div className="form-field">
                            <label className="form-label">Name</label>
                            <input className="input-field" value={profileForm.name} onChange={(e) => handleProfileField('name', e.target.value)} />
                        </div>
                        <div className="form-field">
                            <label className="form-label"><Mail size={14} /> Email</label>
                            <input className="input-field" type="email" value={profileForm.email} onChange={(e) => handleProfileField('email', e.target.value)} />
                        </div>
                        <div className="form-field">
                            <label className="form-label"><Phone size={14} /> Phone</label>
                            <input className="input-field" value={profileForm.phone} onChange={(e) => handleProfileField('phone', e.target.value)} />
                        </div>
                        {isRecruiter && (
                            <div className="form-field">
                                <label className="form-label"><Building2 size={14} /> Company Name</label>
                                <input className="input-field" value={profileForm.companyName} onChange={(e) => handleProfileField('companyName', e.target.value)} />
                            </div>
                        )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button className="btn btn-primary" onClick={handleSaveProfile} disabled={savingProfile}>
                            {savingProfile ? <Loader size={16} className="spin" /> : 'Save Profile'}
                        </button>
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
                <div className="settings-card-header">
                    <User size={20} />
                    <h3>Skills</h3>
                </div>
                <div className="settings-card-body" style={{ display: 'grid', gap: 16 }}>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        <input
                            className="input-field"
                            style={{ flex: '1 1 260px' }}
                            placeholder="Add a skill"
                            value={skillDraft}
                            onChange={(e) => setSkillDraft(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddSkill();
                                }
                            }}
                        />
                        <button className="btn btn-primary" onClick={handleAddSkill} disabled={savingSkills}>
                            {savingSkills ? <Loader size={16} className="spin" /> : <><Plus size={16} /> Add Skill</>}
                        </button>
                    </div>

                    <div style={{ display: 'grid', gap: 10 }}>
                        {skills.length === 0 ? (
                            <div style={{ color: 'var(--text-secondary)' }}>No skills added yet.</div>
                        ) : skills.map((skill, index) => (
                            <div key={`${skill}-${index}`} className="settings-row" style={{ alignItems: 'center', gap: 12 }}>
                                {editingSkillIndex === index ? (
                                    <>
                                        <input
                                            className="input-field"
                                            style={{ flex: 1 }}
                                            value={editingSkillValue}
                                            onChange={(e) => setEditingSkillValue(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleSaveSkillEdit();
                                                }
                                            }}
                                        />
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <button className="btn btn-secondary" onClick={handleSaveSkillEdit} disabled={savingSkills}>
                                                <Check size={16} />
                                            </button>
                                            <button
                                                className="btn btn-secondary"
                                                onClick={() => {
                                                    setEditingSkillIndex(-1);
                                                    setEditingSkillValue('');
                                                }}
                                                disabled={savingSkills}
                                            >
                                                <X size={16} />
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <span style={{ flex: 1 }}>{skill}</span>
                                        <div style={{ display: 'flex', gap: 8 }}>
                                            <button className="btn btn-secondary" onClick={() => handleStartEditSkill(index)} disabled={savingSkills}>
                                                <Pencil size={16} />
                                            </button>
                                            <button className="btn btn-ghost" onClick={() => handleDeleteSkill(index)} disabled={savingSkills}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <div className="settings-card-header">
                    <Palette size={20} />
                    <h3>Appearance</h3>
                </div>
                <div className="settings-card-body">
                    <div className="settings-row">
                        <span>Theme</span>
                        <button className={`theme-toggle-animated ${state.theme}`} onClick={handleThemeToggle}>
                            <div className="theme-toggle-stars">
                                <div className="theme-toggle-star" />
                                <div className="theme-toggle-star" />
                                <div className="theme-toggle-star" />
                            </div>
                            <div className="theme-toggle-thumb">
                                {state.theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
                            </div>
                        </button>
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                <div className="settings-card-header">
                    <Bell size={20} />
                    <h3>Notifications</h3>
                </div>
                <div className="settings-card-body">
                    <ToggleRow
                        label="Email Notifications"
                        checked={notificationForm.emailNotifications}
                        onChange={() => handleNotificationToggle('root', 'emailNotifications')}
                    />
                    <ToggleRow
                        label="Weekly Reports"
                        checked={notificationForm.weeklyReport}
                        onChange={() => handleNotificationToggle('root', 'weeklyReport')}
                    />
                    {isRecruiter ? (
                        <>
                            <ToggleRow
                                label="New application received"
                                checked={notificationForm.recruiterNotifications.newApplicationReceived}
                                onChange={() => handleNotificationToggle('recruiterNotifications', 'newApplicationReceived')}
                            />
                            <ToggleRow
                                label="Applicant passed interview"
                                checked={notificationForm.recruiterNotifications.applicantPassedInterview}
                                onChange={() => handleNotificationToggle('recruiterNotifications', 'applicantPassedInterview')}
                            />
                            <ToggleRow
                                label="Applicant completed step"
                                checked={notificationForm.recruiterNotifications.applicantCompletedStep}
                                onChange={() => handleNotificationToggle('recruiterNotifications', 'applicantCompletedStep')}
                            />
                        </>
                    ) : (
                        <>
                            <ToggleRow
                                label="Shortlisted for a job"
                                checked={notificationForm.applicantNotifications.shortlisted}
                                onChange={() => handleNotificationToggle('applicantNotifications', 'shortlisted')}
                            />
                            <ToggleRow
                                label="Application status changes"
                                checked={notificationForm.applicantNotifications.applicationStatusChange}
                                onChange={() => handleNotificationToggle('applicantNotifications', 'applicationStatusChange')}
                            />
                        </>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                        <button className="btn btn-primary" onClick={handleSaveNotifications}>Save Notifications</button>
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                <div className="settings-card-header">
                    <Shield size={20} />
                    <h3>Security</h3>
                </div>
                <div className="settings-card-body" style={{ display: 'grid', gap: 12 }}>
                    <input
                        type="password"
                        className="input-field"
                        placeholder="Current password"
                        value={passwordForm.current}
                        onChange={(e) => setPasswordForm((prev) => ({ ...prev, current: e.target.value }))}
                    />
                    <input
                        type="password"
                        className="input-field"
                        placeholder="New password"
                        value={passwordForm.next}
                        onChange={(e) => setPasswordForm((prev) => ({ ...prev, next: e.target.value }))}
                    />
                    <input
                        type="password"
                        className="input-field"
                        placeholder="Confirm new password"
                        value={passwordForm.confirm}
                        onChange={(e) => setPasswordForm((prev) => ({ ...prev, confirm: e.target.value }))}
                    />
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button className="btn btn-primary" onClick={handlePasswordChange} disabled={savingPassword}>
                            {savingPassword ? <Loader size={16} className="spin" /> : <><Key size={16} /> Change Password</>}
                        </button>
                    </div>
                </div>
            </motion.div>

            <motion.div className="settings-card" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
                <div className="settings-card-header">
                    <Trash2 size={20} />
                    <h3>Danger Zone</h3>
                </div>
                <div className="settings-card-body">
                    <div className="settings-row">
                        <span>Delete Account</span>
                        <button className="btn btn-ghost" style={{ color: 'var(--error-500)' }} onClick={handleDeleteAccount}>
                            <Trash2 size={16} /> Delete
                        </button>
                    </div>
                </div>
            </motion.div>

            <div style={{ textAlign: 'center', marginTop: 32 }}>
                <button className="btn btn-secondary btn-lg" onClick={async () => {
                    await logoutUser();
                    navigate('/');
                }}>
                    Sign Out
                </button>
            </div>
        </div>
    );
}
