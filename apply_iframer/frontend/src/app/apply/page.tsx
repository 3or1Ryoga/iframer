'use client';

import Layout from '@/components/Layout';
import ApplicationForm from '@/components/ApplicationForm';
import type { Job, ApplicationFormData } from '@/types';

const job: Job = {
    id: 'job-001',
    title: 'Frontend Engineer',
    company: 'Your Company',
    location: 'Remote',
    description: 'Build a modern applicant iframe experience.',
    requirements: ['React', 'TypeScript'],
    employmentType: 'full-time',
    remote: true,
    experience: 'mid',
    skills: ['React', 'TypeScript', 'CSS'],
    postedDate: new Date(),
    isActive: true,
};

export default function ApplyPage() {
    const onSubmit = async (data: ApplicationFormData) => {
        const url = process.env.NEXT_PUBLIC_GAS_API_URL!;
        const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        });
        if (!res.ok) {
        throw new Error('Failed to submit');
        }
    };

    return (
        <Layout title="Apply - Frontend Engineer">
        <ApplicationForm job={job} onSubmit={onSubmit} />
        </Layout>
    );
}