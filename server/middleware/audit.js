import AuditLog from '../models/AuditLog.js';

/**
 * Audit logging middleware — automatically logs admin actions.
 * Use as route-level middleware: router.put('/:id/ban', auditAction('USER_BAN', 'user'), handler)
 */
export const auditAction = (action, resourceType) => {
    return (req, res, next) => {
        // Store original json method to intercept the response
        const originalJson = res.json.bind(res);

        res.json = function (data) {
            // Only log on successful responses
            if (res.statusCode >= 200 && res.statusCode < 300 && data?.success !== false) {
                const logEntry = {
                    actor: req.user?._id,
                    actorEmail: req.user?.email || '',
                    action,
                    resourceType,
                    resourceId: req.params?.id || req.body?.resourceId || '',
                    description: `${action} on ${resourceType}${req.params?.id ? ` (${req.params.id})` : ''}`,
                    previousState: req._auditPreviousState || null,
                    newState: req._auditNewState || null,
                    ipAddress: req.ip || req.connection?.remoteAddress || '',
                    userAgent: req.headers['user-agent'] || '',
                    metadata: req._auditMetadata || {},
                };

                // Fire and forget — don't block the response
                AuditLog.create(logEntry).catch(err => {
                    console.error('Audit log write failed:', err.message);
                });
            }

            return originalJson(data);
        };

        next();
    };
};

/**
 * Helper to set audit context in route handlers.
 * Usage: req.setAuditContext({ previousState: oldUser, newState: updatedUser });
 */
export const setAuditHelpers = (req, res, next) => {
    req.setAuditContext = (context) => {
        if (context.previousState) req._auditPreviousState = context.previousState;
        if (context.newState) req._auditNewState = context.newState;
        if (context.metadata) req._auditMetadata = context.metadata;
    };
    next();
};
