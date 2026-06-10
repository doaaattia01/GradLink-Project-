import { Router } from 'express';
import UserNotification from '../models/UserNotification.js';

const router = Router();

router.get('/', async (req, res) => {
    try {
        const items = await UserNotification.find({ user: req.user._id, isDismissed: false })
            .populate('notification')
            .sort({ createdAt: -1 })
            .limit(20)
            .lean();

        const notifications = items
            .filter((item) => item.notification)
            .map((item) => ({
                _id: item._id,
                isRead: item.isRead,
                readAt: item.readAt,
                createdAt: item.createdAt,
                title: item.notification.title,
                message: item.notification.message,
                priority: item.notification.priority,
                actionUrl: item.notification.actionUrl || '',
                metadata: item.notification.metadata || {},
            }));

        res.json({
            success: true,
            notifications,
            unreadCount: notifications.filter((item) => !item.isRead).length,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to load notifications' });
    }
});

router.put('/:id/read', async (req, res) => {
    try {
        const userNotification = await UserNotification.findOneAndUpdate(
            { _id: req.params.id, user: req.user._id },
            { isRead: true, readAt: new Date() },
            { new: true }
        ).populate('notification');

        if (!userNotification) {
            return res.status(404).json({ success: false, message: 'Notification not found' });
        }

        res.json({
            success: true,
            notification: {
                _id: userNotification._id,
                isRead: userNotification.isRead,
                readAt: userNotification.readAt,
                actionUrl: userNotification.notification?.actionUrl || '',
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Failed to update notification' });
    }
});

export default router;
