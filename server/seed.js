import mongoose from 'mongoose';
import dotenv from 'dotenv';
import CareerTrack from './models/CareerTrack.js';

dotenv.config();

const CAREER_TRACKS = [
    {
        id: 'frontend',
        title: 'Frontend Developer',
        icon: '🎨',
        description: 'Build beautiful, responsive user interfaces with modern frameworks',
        coreSkills: ['JavaScript', 'React', 'HTML', 'CSS', 'TypeScript', 'Git', 'Responsive Design', 'REST'],
        optionalSkills: ['Vue', 'Angular', 'Tailwind', 'GraphQL', 'Testing', 'Docker', 'Figma'],
        experienceBenchmarks: { internships: 1, projects: 3, certifications: 1 },
        marketDemand: 'high',
        averageSalary: { entry: 55000, mid: 85000, senior: 130000 },
    },
    {
        id: 'backend',
        title: 'Backend Developer',
        icon: '⚙️',
        description: 'Design and build scalable server-side applications and APIs',
        coreSkills: ['Node', 'Express', 'Python', 'SQL', 'MongoDB', 'REST', 'Git', 'Docker'],
        optionalSkills: ['GraphQL', 'AWS', 'Kubernetes', 'CI/CD', 'Testing', 'PostgreSQL', 'Redis'],
        experienceBenchmarks: { internships: 1, projects: 3, certifications: 1 },
        marketDemand: 'high',
        averageSalary: { entry: 60000, mid: 90000, senior: 140000 },
    },
    {
        id: 'fullstack',
        title: 'Full Stack Developer',
        icon: '🚀',
        description: 'Master both frontend and backend development for end-to-end solutions',
        coreSkills: ['JavaScript', 'React', 'Node', 'Express', 'MongoDB', 'HTML', 'CSS', 'Git', 'REST'],
        optionalSkills: ['TypeScript', 'Docker', 'AWS', 'GraphQL', 'Testing', 'CI/CD', 'PostgreSQL'],
        experienceBenchmarks: { internships: 1, projects: 4, certifications: 2 },
        marketDemand: 'high',
        averageSalary: { entry: 58000, mid: 92000, senior: 145000 },
    },
    {
        id: 'data-analyst',
        title: 'Data Analyst',
        icon: '📊',
        description: 'Transform data into actionable insights using analysis and visualization',
        coreSkills: ['Python', 'SQL', 'Data Analysis', 'Excel', 'Tableau', 'Statistics'],
        optionalSkills: ['Machine Learning', 'R', 'Power BI', 'Git', 'AWS'],
        experienceBenchmarks: { internships: 1, projects: 2, certifications: 1 },
        marketDemand: 'high',
        averageSalary: { entry: 50000, mid: 75000, senior: 110000 },
    },
    {
        id: 'data-scientist',
        title: 'Data Scientist',
        icon: '🧬',
        description: 'Apply machine learning and statistical modeling to solve complex problems',
        coreSkills: ['Python', 'Machine Learning', 'SQL', 'Statistics', 'Data Analysis'],
        optionalSkills: ['Docker', 'AWS', 'Kubernetes', 'Git', 'R', 'Deep Learning'],
        experienceBenchmarks: { internships: 1, projects: 3, certifications: 2 },
        marketDemand: 'high',
        averageSalary: { entry: 65000, mid: 100000, senior: 155000 },
    },
    {
        id: 'uiux',
        title: 'UI/UX Designer',
        icon: '✨',
        description: 'Create intuitive, beautiful user experiences through research and design',
        coreSkills: ['Figma', 'CSS', 'HTML', 'Responsive Design', 'User Research'],
        optionalSkills: ['JavaScript', 'React', 'Tailwind', 'Adobe XD', 'Prototyping'],
        experienceBenchmarks: { internships: 1, projects: 4, certifications: 1 },
        marketDemand: 'medium',
        averageSalary: { entry: 48000, mid: 75000, senior: 120000 },
    },
    {
        id: 'devops',
        title: 'DevOps Engineer',
        icon: '🔧',
        description: 'Automate development pipelines and manage cloud infrastructure',
        coreSkills: ['Docker', 'Kubernetes', 'AWS', 'CI/CD', 'Git', 'Linux'],
        optionalSkills: ['Python', 'Terraform', 'Ansible', 'Monitoring', 'Bash'],
        experienceBenchmarks: { internships: 1, projects: 2, certifications: 2 },
        marketDemand: 'high',
        averageSalary: { entry: 65000, mid: 95000, senior: 150000 },
    },
    {
        id: 'mobile',
        title: 'Mobile Developer',
        icon: '📱',
        description: 'Build native and cross-platform mobile applications',
        coreSkills: ['JavaScript', 'React', 'TypeScript', 'Git', 'REST', 'Mobile Development'],
        optionalSkills: ['Swift', 'Kotlin', 'Flutter', 'Firebase', 'Testing', 'Docker'],
        experienceBenchmarks: { internships: 1, projects: 3, certifications: 1 },
        marketDemand: 'high',
        averageSalary: { entry: 58000, mid: 88000, senior: 135000 },
    },
];

async function seed() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB');

        // Upsert career tracks
        for (const track of CAREER_TRACKS) {
            await CareerTrack.findOneAndUpdate(
                { id: track.id },
                track,
                { upsert: true, new: true }
            );
            console.log(`  📌 Seeded: ${track.title}`);
        }

        console.log(`\n✅ Seeded ${CAREER_TRACKS.length} career tracks`);
        process.exit(0);
    } catch (error) {
        console.error('❌ Seed error:', error);
        process.exit(1);
    }
}

seed();
