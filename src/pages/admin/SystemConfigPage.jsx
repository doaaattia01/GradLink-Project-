import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { Save, Settings } from 'lucide-react';
import './AdminPages.css';

export default function SystemConfigPage() {
    const { api, addToast, state } = useApp();
    const [config, setConfig] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => { loadConfig(); }, []);

    const loadConfig = async () => {
        try {
            const data = await api.request('/admin/config');
            if (data.success) setConfig(data.config);
        } catch { }
        setLoading(false);
    };

    if (loading) return <div className="admin-loading"><div className="admin-spinner" /></div>;

    const categories = Object.keys(config);

    return (
        <div>
            <div className="admin-section-header">
                <div>
                    <h1 className="admin-section-title">System Settings</h1>
                    <p className="admin-section-subtitle">View and manage system configuration</p>
                </div>
            </div>

            {categories.length === 0 ? (
                <div className="chart-panel">
                    <div className="admin-empty">
                        <Settings size={40} />
                        <span className="admin-empty-text">No system configurations yet</span>
                        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginTop: 8 }}>
                            Configurations are created automatically when you update matching weights, interview settings, or other admin controls.
                        </p>
                    </div>
                </div>
            ) : (
                categories.map(category => (
                    <div className="chart-panel" key={category} style={{ marginBottom: 20 }}>
                        <h3 className="chart-panel-title" style={{ textTransform: 'capitalize', marginBottom: 16 }}>
                            {category.replace(/_/g, ' ')}
                        </h3>
                        <div style={{ overflowX: 'auto' }}>
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Key</th>
                                        <th>Value</th>
                                        <th>Description</th>
                                        <th>Last Modified By</th>
                                        <th>Updated</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {config[category].map(item => (
                                        <tr key={item._id}>
                                            <td><code style={{ fontSize: '0.82rem', background: 'var(--surface-2)', padding: '2px 6px', borderRadius: 4 }}>{item.key}</code></td>
                                            <td>
                                                <code style={{ fontSize: '0.82rem', color: 'var(--primary-400)' }}>
                                                    {typeof item.value === 'object' ? JSON.stringify(item.value) : String(item.value)}
                                                </code>
                                            </td>
                                            <td style={{ fontSize: '0.82rem', color: 'var(--text-tertiary)' }}>{item.description || '-'}</td>
                                            <td style={{ fontSize: '0.82rem' }}>{item.lastModifiedBy?.name || '-'}</td>
                                            <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                                                {item.updatedAt ? new Date(item.updatedAt).toLocaleDateString() : '-'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ))
            )}
        </div>
    );
}
