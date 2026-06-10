import multer from 'multer';
import path from 'path';

// Configure storage
const storage = multer.memoryStorage(); // Store in memory for processing

// File filter — only allow CV file types
const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    const allowedExtensions = ['.pdf', '.docx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(file.mimetype) || allowedExtensions.includes(ext)) {
        cb(null, true);
    } else {
        console.warn('CV upload fileFilter rejected', {
            routeReached: true,
            fieldName: file.fieldname,
            fileName: file.originalname,
            mimeType: file.mimetype,
            extension: ext,
            rejectionReason: 'unsupported-file-type',
        });
        cb(new Error('Only PDF and DOCX CV files are allowed'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB max
    },
});

export default upload;
