import {Link, useNavigate, useParams} from "react-router";
import {useEffect, useState} from "react";
import {usePuterStore} from "~/lib/puter";
import Summary from "~/components/Summary";
import ATS from "~/components/ATS";
import Details from "~/components/Details";
import {prepareInstructions} from "../../constants";
import { asset } from "~/lib/utils";

export const meta = () => ([
    { title: 'Resumind | Review ' },
    { name: 'description', content: 'Detailed overview of your resume' },
])

const Resume = () => {
    const { auth, isLoading, fs, kv, ai } = usePuterStore();
    const { id } = useParams();
    const [imageUrl, setImageUrl] = useState('');
    const [resumeUrl, setResumeUrl] = useState('');
    const [feedback, setFeedback] = useState<Feedback | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        if(!isLoading && !auth.isAuthenticated) navigate(`/auth?next=/resume/${id}`);
    }, [isLoading])

    useEffect(() => {
        let cancelled = false;
        let analyzing = false;

        const parseJsonSafe = (text: string): any | null => {
            if (!text) return null;
            // Strip code fences if present
            const fenced = text.match(/```[a-zA-Z]*\n([\s\S]*?)```/);
            const raw = fenced ? fenced[1] : text;
            // Try to isolate the JSON object by braces
            const start = raw.indexOf('{');
            const end = raw.lastIndexOf('}');
            const slice = start >= 0 && end > start ? raw.slice(start, end + 1) : raw;
            try { return JSON.parse(slice); } catch (e) {
                console.error('resume: JSON parse failed', e, { raw: text });
                return null;
            }
        };

        const sanitizeFeedback = (fb: any, data: any, resumeExtract?: string): Feedback => {
            const mime = (data?.originalMimeType || '').toLowerCase();
            const isCommonFormat = mime.includes('pdf') || mime.includes('docx') || mime.includes('msword') || mime.includes('vnd.openxmlformats-officedocument');
            const clone: Feedback = JSON.parse(JSON.stringify(fb));
            // Ensure structure exists
            clone.ATS = clone.ATS || { score: 0, tips: [] } as any;
            clone.structure = clone.structure || { score: 0, tips: [] } as any;
            const genericFormatPatterns = [
                /common file format/i,
                /use common file format/i,
                /use common file formats/i,
                /\.docx|pdf/i,
                /complex formatting/i,
                /graphics/i,
            ];
            if (isCommonFormat && Array.isArray(clone.ATS.tips)) {
                clone.ATS.tips = clone.ATS.tips.filter((t: any) => {
                    const tipText = `${t?.tip || ''} ${t?.explanation || ''}`;
                    return !genericFormatPatterns.some(p => p.test(tipText));
                });
            }

            // Reduce false "no sections" claims if typical headers are detected in OCR text
            const extract = (resumeExtract || '').toLowerCase();
            const hasTypicalHeaders = /(summary|profile|objective|experience|employment|work experience|professional experience|education|skills|projects|certifications|awards|publications|contact)/i.test(extract);
            const badStructurePatterns = [
                /no clear section/i,
                /no distinct section/i,
                /missing section header/i,
                /no section divider/i,
                /lack of clear section/i,
            ];
            if (hasTypicalHeaders && Array.isArray(clone.structure.tips)) {
                clone.structure.tips = clone.structure.tips.filter((t: any) => {
                    const tipText = `${t?.tip || ''} ${t?.explanation || ''}`;
                    return !badStructurePatterns.some(p => p.test(tipText));
                });
            }
            // Also remove heading-related ATS tips if headers are clearly present
            if (hasTypicalHeaders && Array.isArray(clone.ATS.tips)) {
                const headingPatterns = [/ATS-?friendly headings/i, /clear headings?/i, /use headings?/i];
                clone.ATS.tips = clone.ATS.tips.filter((t: any) => {
                    const tipText = `${t?.tip || ''} ${t?.explanation || ''}`;
                    return !headingPatterns.some(p => p.test(tipText));
                });
            }

            // Ensure at least some tips exist per section if AI returned none (do this BEFORE deriving scores)
            const ensureTips = (arr: any[], fallback: any[]) => (Array.isArray(arr) && arr.length > 0 ? arr : fallback);
            const resumeHasMetrics = /\b(\d{1,3}%|\$\d|\+\d|\b[increased|reduced|grew|improved]\b)/i.test(resumeExtract || '');

            const atsFallback = [
                { type: 'improve', tip: 'Optimize for keywords from the job description' },
                ...(hasTypicalHeaders ? [] : [{ type: 'improve', tip: 'Use clear, ATS-friendly headings (e.g., Experience, Education, Skills)' }]),
                { type: 'good', tip: isCommonFormat ? 'Compatible file format used (PDF/DOCX)' : 'Use a common file format (PDF/DOCX)' },
            ];
            clone.ATS.tips = ensureTips(clone.ATS.tips || [], atsFallback);
            clone.toneAndStyle = clone.toneAndStyle || { score: 0, tips: [] } as any;
            clone.content = clone.content || { score: 0, tips: [] } as any;
            clone.structure = clone.structure || { score: 0, tips: [] } as any;
            clone.skills = clone.skills || { score: 0, tips: [] } as any;
            clone.toneAndStyle.tips = ensureTips(clone.toneAndStyle.tips || [], [
                { type: resumeHasMetrics ? 'good' : 'improve', tip: resumeHasMetrics ? 'Uses measurable impact' : 'Add measurable impact', explanation: resumeHasMetrics ? 'Resume mentions numbers/metrics that quantify results.' : 'Add numbers (%, $, time saved) to show outcomes.' },
                { type: 'improve', tip: 'Tailor tone to the target role', explanation: 'Mirror keywords and responsibilities from the job description briefly in relevant bullets.' },
            ]);
            clone.content.tips = ensureTips(clone.content.tips || [], [
                { type: 'improve', tip: 'Prioritize most relevant experience', explanation: 'Move the most relevant projects/roles near the top and tighten unrelated items.' },
                { type: 'improve', tip: 'Show outcomes, not duties', explanation: 'Rewrite bullets to focus on achievements and results rather than listing responsibilities.' },
            ]);
            clone.structure.tips = ensureTips(clone.structure.tips || [], [
                { type: 'good', tip: hasTypicalHeaders ? 'Clear section headers detected' : 'Add clear section headers', explanation: hasTypicalHeaders ? 'OCR detected typical headers (e.g., Experience, Education, Skills).' : 'Use clear headers like Experience, Education, Skills to aid scanning.' },
                { type: 'improve', tip: 'Consistent bullet and spacing', explanation: 'Use one bullet style and consistent spacing/margins across sections.' },
            ]);
            clone.skills.tips = ensureTips(clone.skills.tips || [], [
                { type: 'improve', tip: 'Highlight core tools and frameworks', explanation: 'List the top tools and frameworks relevant to the job description first.' },
                { type: 'improve', tip: 'Group skills by category', explanation: 'Group languages, frameworks, tools, cloud, etc., for readability.' },
            ]);

            // Keep scores within 0-100 range just in case
            const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
            const deriveFromTips = (tips: any[] | undefined, bounds: { min?: number; max?: number } = {}) => {
                const arr = Array.isArray(tips) ? tips : [];
                if (!arr.length) return 0;
                const good = arr.filter(t => (t?.type || '').toLowerCase() === 'good').length;
                const improve = arr.filter(t => (t?.type || '').toLowerCase() === 'improve').length;
                const total = good + improve;
                if (!total) return 0;
                const ratio = (good - improve) / total; // -1..1
                let score = 55 + Math.round(ratio * 35); // base around mid, swing +/-35
                if (good > 0 && improve === 0) score += 5;
                if (improve > good * 2) score -= 5;
                const min = bounds.min ?? 35;
                const max = bounds.max ?? 90;
                return clamp(Math.max(min, Math.min(max, score)));
            };

            const n = (v: any) => Number.isFinite(Number(v)) ? Number(v) : 0;
            clone.ATS.score = clamp(n(clone.ATS?.score ?? 0));
            clone.toneAndStyle.score = clamp(n(clone.toneAndStyle.score ?? 0));
            clone.content.score = clamp(n(clone.content.score ?? 0));
            clone.structure.score = clamp(n(clone.structure.score ?? 0));
            clone.skills.score = clamp(n(clone.skills.score ?? 0));

            // Derive non-zero scores from tips when model omitted numbers (now that tips are ensured)
            if (!clone.toneAndStyle.score) clone.toneAndStyle.score = deriveFromTips(clone.toneAndStyle.tips);
            if (!clone.content.score) clone.content.score = deriveFromTips(clone.content.tips);
            if (!clone.structure.score) clone.structure.score = deriveFromTips(clone.structure.tips);
            if (!clone.skills.score) clone.skills.score = deriveFromTips(clone.skills.tips);

            // Fallback: if ATS score missing, infer from tips or other categories
            if (!clone.ATS.score) {
                const fromTips = deriveFromTips(clone.ATS.tips, { min: 35, max: 95 });
                if (fromTips) clone.ATS.score = fromTips;
            }
            if (!clone.ATS.score) {
                const arr = [clone.toneAndStyle.score, clone.content.score, clone.structure.score, clone.skills.score].filter((v) => v > 0);
                if (arr.length) clone.ATS.score = clamp(arr.reduce((a, b) => a + b, 0) / arr.length);
            }

            // Compute overallScore if missing or zero using weighted average of categories (including ATS)
            const scores = [clone.ATS.score, clone.toneAndStyle.score, clone.content.score, clone.structure.score, clone.skills.score].filter((n) => typeof n === 'number');
            let overall = Number(clone.overallScore ?? 0);
            if (!overall) {
                if (scores.length) overall = clamp(scores.reduce((a, b) => a + b, 0) / scores.length);
                else overall = 65; // neutral fallback
            }
            clone.overallScore = clamp(overall);

            return clone;
        };

        const loadAndMaybeAnalyze = async () => {
            const resume = await kv.get(`resume:${id}`);
            if (!resume) return;
            const data = JSON.parse(resume);

            let resumeExtract = '';

            // Load files (best-effort)
            try {
                const resumeBlob = await fs.read(data.resumePath);
                if (resumeBlob) {
                    const pdfBlob = new Blob([resumeBlob], { type: 'application/pdf' });
                    const resumeUrl = URL.createObjectURL(pdfBlob);
                    if (!cancelled) setResumeUrl(resumeUrl);
                }
            } catch (e) {
                console.warn('resume: failed to read resume PDF', e);
            }
            try {
                const imageBlob = await fs.read(data.imagePath);
                if (imageBlob) {
                    const imageUrl = URL.createObjectURL(imageBlob);
                    if (!cancelled) setImageUrl(imageUrl);
                    // OCR extract to improve grounding for structure detection
                    try {
                        // Puter OCR expects a string path in some environments; pass the stored file path
                        const text = await ai.img2txt(data.imagePath as string);
                        if (text) resumeExtract = String(text).slice(0, 4000); // cap length
                    } catch (err) {
                        console.warn('resume: OCR failed (non-fatal)', err);
                    }
                }
            } catch (e) {
                console.warn('resume: failed to read resume image', e);
            }

            // If feedback already present and looks like an object, use it
            if (data.feedback && typeof data.feedback === 'object') {
                if (!cancelled) setFeedback(data.feedback as Feedback);
                return;
            }

            // Otherwise, kick off analysis once
            if (analyzing || !auth.isAuthenticated) return;
            analyzing = true;

            try {
                const resp = await ai.feedback(
                    data.resumePath,
                    prepareInstructions({
                        jobTitle: data.jobTitle || '',
                        jobDescription: data.jobDescription || '',
                        fileName: data.originalFileName || '',
                        fileType: data.originalMimeType || '',
                        resumeExtract,
                    })
                );
                if (!resp) throw new Error('AI analysis did not return a response');

                const content = (resp as any).message?.content;
                let feedbackText: any = undefined;
                if (typeof content === 'string') {
                    feedbackText = content;
                } else if (Array.isArray(content)) {
                    const partWithText = content.find((c: any) => typeof c?.text === 'string');
                    feedbackText = partWithText?.text ?? content?.[0]?.text;
                }
                const parsed = typeof feedbackText === 'string' ? parseJsonSafe(feedbackText) : null;
                if (!parsed) throw new Error('Failed to parse AI analysis JSON');

                const cleaned = sanitizeFeedback(parsed, data, resumeExtract);
                data.feedback = cleaned;
                await kv.set(`resume:${id}` as string, JSON.stringify(data));
                if (!cancelled) setFeedback(cleaned as Feedback);
            } catch (e: any) {
                console.error('resume: analysis failed', e);
            }
        };

        loadAndMaybeAnalyze();
        return () => { cancelled = true; };
    }, [id]);

    return (
        <main className="!pt-0">
            <nav className="resume-nav">
                <Link to="/" className="back-button">
                    <img src={asset('icons/back.svg')} alt="logo" className="w-2.5 h-2.5" />
                    <span className="text-gray-800 text-sm font-semibold">Back to Homepage</span>
                </Link>
            </nav>
            <div className="flex flex-row w-full max-lg:flex-col-reverse">
                <section className="feedback-section bg-cover h-[100vh] sticky top-0 items-center justify-center" style={{ backgroundImage: `url(${asset('images/bg-small.svg')})` }}>
                    {imageUrl && resumeUrl && (
                        <div className="animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[90%] max-wxl:h-fit w-fit">
                            <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                                <img
                                    src={imageUrl}
                                    className="w-full h-full object-contain rounded-2xl"
                                    title="resume"
                                />
                            </a>
                        </div>
                    )}
                </section>
                <section className="feedback-section">
                    <h2 className="text-4xl !text-black font-bold">Resume Review</h2>
                    {feedback ? (
                        <div className="flex flex-col gap-8 animate-in fade-in duration-1000">
                            <Summary feedback={feedback} />
                            <ATS score={feedback.ATS.score || 0} suggestions={feedback.ATS.tips || []} />
                            <Details feedback={feedback} />
                        </div>
                    ) : (
                        <img src={asset('images/resume-scan-2.gif')} className="w-full" />
                    )}
                </section>
            </div>
        </main>
    )
}
export default Resume