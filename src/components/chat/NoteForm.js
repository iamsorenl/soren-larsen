import React, { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Box, Button, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { track } from '../../analytics';
import { sendNote } from './chatApi';
import ChatAction from './ChatAction';

const WHO = ['Recruiter', 'Founder', 'Engineer', 'Student', 'Other'];
const LOOKING_FOR = ['Someone to hire', 'Help on a project', 'Coffee or a chat', 'Just saying hi'];
const QUESTIONS = ['Who are you?', 'What are you looking for?', 'Anything to add?', 'How can I reach you?'];
// Ways to reply. Each value is kept under its own key in `fields`.
const REACH = {
    email: { option: 'Email', label: 'Email', type: 'email', autoComplete: 'email', pattern: '[^\\s@]+@[^\\s@]+\\.[^\\s@]+', title: 'Use a full address, like name@example.com' },
    phone: { option: 'Phone number', label: 'Phone number', type: 'tel', autoComplete: 'tel', pattern: '(\\D*\\d){7,}\\D*', title: 'Use a full phone number' },
    link: { option: 'Other link', label: 'Link', type: 'text', autoComplete: 'url', pattern: '\\s*\\S+\\.\\S+\\s*', title: 'Use a link, like linkedin.com/in/you' },
};
const LAST = QUESTIONS.length - 1;

// A native radio or checkbox drawn as a chip.
function Choice({ type, label, checked, onChange, onClick }) {
    return (
        <Box component="label" onClick={onClick} sx={{ position: 'relative', cursor: 'pointer' }}>
            <Box
                component="input"
                type={type}
                name={type === 'radio' ? 'who' : 'lookingFor'}
                checked={checked}
                onChange={onChange}
                sx={{ position: 'absolute', inset: 0, m: 0, opacity: 0, pointerEvents: 'none' }}
            />
            <Box
                component="span"
                sx={(t) => ({
                    display: 'block',
                    px: 1.5,
                    py: 0.75,
                    fontSize: 14,
                    borderRadius: '999px',
                    border: `1px solid ${checked ? t.palette.primary.main : alpha(t.palette.primary.main, 0.4)}`,
                    bgcolor: checked ? 'primary.main' : 'transparent',
                    color: checked ? 'primary.contrastText' : 'text.primary',
                    '&:hover': { borderColor: 'primary.main' },
                    'input:focus-visible + &': { outline: `2px solid ${t.palette.text.primary}`, outlineOffset: 2 },
                })}
            >
                {label}
            </Box>
        </Box>
    );
}

// Leave-a-note form shown inside the chat, one question at a time. The worker
// holds the destination address; nothing about it lives here.
function NoteForm() {
    const [step, setStep] = useState(0);
    const [who, setWho] = useState('');
    const [title, setTitle] = useState('');
    const [lookingFor, setLookingFor] = useState([]);
    const [fields, setFields] = useState({ name: '', email: '', phone: '', link: '', message: '' });
    const [method, setMethod] = useState('email');
    const [status, setStatus] = useState('idle'); // idle | sending | sent | error
    const question = useRef(null);
    const titleInput = useRef(null);
    const shownStep = useRef(0);

    useEffect(() => {
        if (shownStep.current === step) return;
        shownStep.current = step;
        question.current.focus();
    }, [step]);

    useEffect(() => { track('note_step', { step: 1, question: QUESTIONS[0] }); }, []);

    const advance = (next, answers) => {
        setStep(next);
        track('note_step', { step: next + 1, question: QUESTIONS[next], ...answers });
    };

    const set = (key) => (e) => setFields((f) => ({ ...f, [key]: e.target.value }));
    const toggle = (item) => setLookingFor((l) => (l.includes(item) ? l.filter((x) => x !== item) : [...l, item]));

    // Tapping a chip answers and moves on. Keyboard clicks land on the input
    // itself and only select, so arrow keys can browse the options.
    const pickWho = (item) => (e) => {
        if (e.target.tagName === 'INPUT') return;
        e.preventDefault();
        if (item === 'Other') {
            // Focus inside the tap itself, or iOS will not open the keyboard.
            flushSync(() => setWho(item));
            titleInput.current.focus();
            return;
        }
        setWho(item);
        advance(1, { who: item });
    };

    const role = who === 'Other' ? title.trim() : who;

    async function submit(e) {
        e.preventDefault();
        if (step < LAST) {
            advance(step + 1, [{ who }, { looking_for: lookingFor }][step]);
            return;
        }
        setStatus('sending');
        const byEmail = method === 'email';
        const reach = byEmail ? '' : `Reach me at: ${fields[method].trim()}\n`;
        const answers = `${reach}I am: ${role}\nLooking for: ${LOOKING_FOR.filter((x) => lookingFor.includes(x)).join(', ')}`;
        const extra = fields.message.trim();
        try {
            await sendNote({ name: fields.name, email: byEmail ? fields.email : '', message: extra ? `${answers}\n\n${extra}` : answers });
            setStatus('sent');
            track('note_sent', { who, looking_for: lookingFor, reach_by: method });
        } catch {
            setStatus('error');
            track('note_failed');
        }
    }

    if (status === 'sent') return <Typography variant="body2" role="status">Sent. Soren will get back to you.</Typography>;

    const sending = status === 'sending';
    const unanswered = (step === 0 && !role) || (step === 1 && !lookingFor.length);

    return (
        <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, width: '100%' }}>
            <Typography variant="caption" color="text.secondary">{`${step + 1} of ${QUESTIONS.length}`}</Typography>
            <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
                <Typography ref={question} component="legend" tabIndex={-1} sx={{ p: 0, mb: 1.25, fontWeight: 600, outline: 'none' }}>
                    {QUESTIONS[step]}
                </Typography>
                {step === 0 && (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        {WHO.map((w) => (
                            <Choice key={w} type="radio" label={w} checked={who === w} onChange={() => setWho(w)} onClick={pickWho(w)} />
                        ))}
                    </Box>
                )}
                {step === 0 && who === 'Other' && (
                    <TextField label="Your title" size="small" fullWidth required value={title} onChange={(e) => setTitle(e.target.value)} inputRef={titleInput} inputProps={{ maxLength: 60 }} sx={{ mt: 1.5 }} />
                )}
                {step === 1 && (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        {LOOKING_FOR.map((l) => (
                            <Choice key={l} type="checkbox" label={l} checked={lookingFor.includes(l)} onChange={() => toggle(l)} />
                        ))}
                    </Box>
                )}
                {step === 2 && (
                    <Box sx={{ pt: 0.75 }}>
                        <TextField label="Message (optional)" size="small" fullWidth multiline minRows={3} value={fields.message} onChange={set('message')} inputProps={{ maxLength: 1600 }} />
                    </Box>
                )}
                {step === LAST && (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, pt: 0.75 }}>
                        <TextField label="Name" size="small" required autoComplete="name" value={fields.name} onChange={set('name')} inputProps={{ maxLength: 100 }} />
                        <TextField select label="Best way to reach you" size="small" value={method} onChange={(e) => setMethod(e.target.value)} SelectProps={{ native: true }}>
                            {Object.entries(REACH).map(([key, r]) => <option key={key} value={key}>{r.option}</option>)}
                        </TextField>
                        <TextField
                            key={method}
                            label={REACH[method].label}
                            type={REACH[method].type}
                            size="small"
                            required
                            autoComplete={REACH[method].autoComplete}
                            value={fields[method]}
                            onChange={set(method)}
                            inputProps={{ maxLength: 200, pattern: REACH[method].pattern, title: REACH[method].title }}
                        />
                    </Box>
                )}
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
                {step > 0 && <Button type="button" size="small" disabled={sending} onClick={() => setStep(step - 1)}>Back</Button>}
                <Button type="submit" size="small" variant="contained" disabled={sending || unanswered}>
                    {step === LAST ? 'Send' : 'Next'}
                </Button>
            </Box>
            {status === 'error' && (
                <>
                    <Typography variant="body2" role="alert">Could not send your note. You can reach Soren here instead.</Typography>
                    <ChatAction action={{ type: 'contact' }} />
                </>
            )}
        </Box>
    );
}

export default NoteForm;
