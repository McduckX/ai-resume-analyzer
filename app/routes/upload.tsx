import {type FormEvent, useEffect, useState} from 'react'
import Navbar from "~/components/Navbar";
import FileUploader from "~/components/FileUploader";
import {usePuterStore} from "~/lib/puter";
import {useNavigate} from "react-router";
import {convertPdfToImage} from "~/lib/pdf2img";
import {generateUUID} from "~/lib/utils";
import {prepareInstructions} from "../../constants";
import { asset } from "~/lib/utils";

const Upload = () => {
    const { auth, isLoading, fs, ai, kv } = usePuterStore();
    const navigate = useNavigate();
    const [isProcessing, setIsProcessing] = useState(false);
    const [statusText, setStatusText] = useState('');
    const [file, setFile] = useState<File | null>(null);

    // Controlled fields with sessionStorage persistence to survive auth redirects
    const [companyName, setCompanyName] = useState<string>(() => (typeof window !== 'undefined' ? sessionStorage.getItem('upload:companyName') || '' : ''));
    const [jobTitle, setJobTitle] = useState<string>(() => (typeof window !== 'undefined' ? sessionStorage.getItem('upload:jobTitle') || '' : ''));
    const [jobDescription, setJobDescription] = useState<string>(() => (typeof window !== 'undefined' ? sessionStorage.getItem('upload:jobDescription') || '' : ''));

    useEffect(() => { if (typeof window !== 'undefined') sessionStorage.setItem('upload:companyName', companyName) }, [companyName]);
    useEffect(() => { if (typeof window !== 'undefined') sessionStorage.setItem('upload:jobTitle', jobTitle) }, [jobTitle]);
    useEffect(() => { if (typeof window !== 'undefined') sessionStorage.setItem('upload:jobDescription', jobDescription) }, [jobDescription]);

    // Ensure user is authenticated before using Puter SDK to avoid auth-induced reloads
    useEffect(() => {
        if (!isLoading && !auth.isAuthenticated) {
            navigate('/auth?next=/upload');
        }
    }, [isLoading, auth.isAuthenticated]);

    const handleFileSelect = (file: File | null) => {
        setFile(file)
    }

    const handleAnalyze = async ({ companyName, jobTitle, jobDescription, file }: { companyName: string, jobTitle: string, jobDescription: string, file: File  }) => {
        setIsProcessing(true);
        try {
            setStatusText('Uploading the file...');
            const uploadedFile = await fs.upload([file]);
            if(!uploadedFile) throw new Error('Failed to upload file');

            setStatusText('Converting to image...');
            const imageResult = await convertPdfToImage(file);
            if(!imageResult.file) {
                console.error('PDF conversion failed', imageResult.error);
                throw new Error(imageResult.error ?? 'Failed to convert PDF to image');
            }

            setStatusText('Uploading the image...');
            const uploadedImage = await fs.upload([imageResult.file]);
            if(!uploadedImage) throw new Error('Failed to upload image');

            setStatusText('Preparing data...');
            const uuid = generateUUID();
            const data = {
                id: uuid,
                resumePath: uploadedFile.path,
                imagePath: uploadedImage.path,
                companyName, jobTitle, jobDescription,
                originalFileName: file.name,
                originalMimeType: file.type || 'application/pdf',
                feedback: '',
            } as any;
            await kv.set(`resume:${uuid}`, JSON.stringify(data));

            // Do not block on AI analysis here to avoid any SDK-induced navigations.
            // Save initial entry and navigate immediately; analysis will run on the resume page.
            setStatusText('Preparing your review page...');
            // Clear persisted form values now that we're done collecting inputs
            try {
                sessionStorage.removeItem('upload:companyName');
                sessionStorage.removeItem('upload:jobTitle');
                sessionStorage.removeItem('upload:jobDescription');
            } catch {}
            console.log(data);
            navigate(`/resume/${uuid}`);
        } catch (err: any) {
            console.error('Analyze flow error:', err);
            setStatusText(`Error: ${err?.message || String(err)}`);
        } finally {
            setIsProcessing(false);
        }
    }

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (isLoading) return;
        if (!auth.isAuthenticated) {
            navigate('/auth?next=/upload');
            return;
        }
        const form = e.currentTarget; // the form itself
        const formData = new FormData(form);

        const companyName = (formData.get('company-name') as string) || '';
        const jobTitle = (formData.get('job-title') as string) || '';
        const jobDescription = (formData.get('job-description') as string) || '';

        if(!file) {
            setStatusText('Please upload a PDF resume first.');
            return;
        }

        handleAnalyze({ companyName, jobTitle, jobDescription, file });
    }

    return (
        <main className="bg-cover" style={{ backgroundImage: `url(${asset('images/bg-main.svg')})` }}>
            <Navbar />

            <section className="main-section">
                <div className="page-heading py-16">
                    <h1>Smart feedback for your dream job</h1>
                    {isProcessing ? (
                        <>
                            <h2>{statusText}</h2>
                            <img src={asset('images/resume-scan.gif')} className="w-full" />
                        </>
                    ) : (
                        <h2>Drop your resume for an ATS score and improvement tips</h2>
                    )}
                    {!isProcessing && (
                        <form id="upload-form" onSubmit={handleSubmit} className="flex flex-col gap-4 mt-8">
                            <div className="form-div">
                                <label htmlFor="company-name">Company Name</label>
                                <input
                                    type="text"
                                    name="company-name"
                                    placeholder="Company Name"
                                    id="company-name"
                                    value={companyName}
                                    onChange={(e) => setCompanyName(e.target.value)}
                                />
                            </div>
                            <div className="form-div">
                                <label htmlFor="job-title">Job Title</label>
                                <input
                                    type="text"
                                    name="job-title"
                                    placeholder="Job Title"
                                    id="job-title"
                                    value={jobTitle}
                                    onChange={(e) => setJobTitle(e.target.value)}
                                />
                            </div>
                            <div className="form-div">
                                <label htmlFor="job-description">Job Description</label>
                                <textarea
                                    rows={5}
                                    name="job-description"
                                    placeholder="Job Description"
                                    id="job-description"
                                    value={jobDescription}
                                    onChange={(e) => setJobDescription(e.target.value)}
                                />
                            </div>

                            <div className="form-div">
                                <label htmlFor="uploader">Upload Resume</label>
                                <FileUploader onFileSelect={handleFileSelect} />
                            </div>

                            <button className="primary-button" type="button" onClick={(e) => {
                                // Safeguard: avoid native form submission refresh
                                if (isLoading) return;
                                if (!auth.isAuthenticated) { navigate('/auth?next=/upload'); return; }
                                if (!file) { setStatusText('Please upload a PDF resume first.'); return; }
                                handleAnalyze({ companyName, jobTitle, jobDescription, file });
                            }}>
                                Analyze Resume
                            </button>
                        </form>
                    )}
                </div>
            </section>
        </main>
    )
}
export default Upload