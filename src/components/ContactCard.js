import React, { useEffect, useRef, useState } from 'react';
import { Box, Card, CardContent, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ContactMail, Phone, Email, GitHub, LinkedIn, X as XIcon, EditNote } from '@mui/icons-material';
import contactInfo from '../data/contact';
import { FONT_DISPLAY, FONT_MONO } from '../theme';
import { NOTE_PROMPT } from './chat/chatConfig';
import SectionHeader from './SectionHeader';
import PaperPlanes from './PaperPlanes';

const openNote = () => window.dispatchEvent(new CustomEvent('portfolio:open-chat', { detail: { prompt: NOTE_PROMPT } }));

// Lets an address wrap only after @, / or - (e.g. "iamsorenl@ gmail.com"),
// never mid-word.
const softBreaks = (v) => v.split(/(?<=[@/-])/).flatMap((part, i) => (i ? [<wbr key={i} />, part] : [part]));

// Example notes the bubble types out. Wording approved by Soren 2026-11-12.
const BUBBLE_LINES = ['Hey Soren, loved the No RAGrets demo…', 'Are you open to talking about a role?', 'Want to grab coffee in SF?'];

// Types each line, holds, deletes, moves on. Reduced motion: first line, still.
const useTyped = (lines, reduced) => {
    const [text, setText] = useState(reduced ? lines[0] : '');
    useEffect(() => {
        if (reduced) { setText(lines[0]); return undefined; }
        let qi = 0;
        let ci = 0;
        let dir = 1;
        const id = setInterval(() => {
            const L = lines[qi];
            if (dir === 1) { ci += 1; if (ci > L.length + 30) dir = -1; } else {
                ci -= 2;
                if (ci <= 0) { ci = 0; dir = 1; qi = (qi + 1) % lines.length; }
            }
            setText(L.slice(0, Math.min(ci, L.length)));
        }, 60);
        return () => clearInterval(id);
    }, [lines, reduced]);
    return text;
};

const ContactCard = () => {
    const { phone, email, github, linkedin, x } = contactInfo[0];
    const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
    const typed = useTyped(BUBBLE_LINES, reduced);
    const cardRef = useRef(null);
    const [target, setTarget] = useState(null);

    const tiles = [
        { label: 'Phone', href: `tel:${phone.replace(/[^\d+]/g, '')}`, value: phone, icon: <Phone /> },
        { label: 'Email', href: `mailto:${email}`, value: email, icon: <Email /> },
        { label: 'GitHub', href: github, value: github.replace(/^https?:\/\//, ''), icon: <GitHub />, external: true },
        { label: 'LinkedIn', href: linkedin, value: linkedin.replace(/^https?:\/\/(www\.)?linkedin\.com\//, '').replace(/\/$/, ''), icon: <LinkedIn />, external: true },
        { label: 'X', href: x, value: `@${x.replace(/\/$/, '').split('/').pop()}`, icon: <XIcon />, external: true },
    ];

    const aim = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const c = cardRef.current.getBoundingClientRect();
        setTarget({ x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2, rx: r.width * 0.7 + 8, ry: r.height * 0.75 + 10 });
    };

    return (
        <Card
            ref={cardRef}
            sx={{
                position: 'relative',
                overflow: 'hidden',
                backgroundColor: 'background.paper',
                borderRadius: '16px',
                height: '100%',
                border: (t) => `1px solid ${t.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)'}`,
            }}
        >
            <PaperPlanes target={target} />
            <CardContent sx={{ position: 'relative', zIndex: 1, p: { xs: 3, md: 4 } }}>
                <SectionHeader eyebrow="Contact" title="Get in touch" icon={<ContactMail />} />

                <Typography
                    component="h3"
                    sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: { xs: '1.75rem', md: '2.5rem' }, lineHeight: 1.15, mt: 1 }}
                >
                    Want to build something together?
                </Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mt: 1.5, maxWidth: 560 }}>
                    Leave me a note and it goes straight to my inbox, or reach me wherever you like.
                </Typography>

                <Box
                    component="button"
                    type="button"
                    onClick={openNote}
                    aria-label="Write me a note"
                    onMouseEnter={aim}
                    onFocus={aim}
                    onMouseLeave={() => setTarget(null)}
                    onBlur={() => setTarget(null)}
                    sx={(th) => ({
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: 2,
                        width: '100%',
                        maxWidth: 560,
                        mt: 3,
                        p: { xs: 2.5, md: 3 },
                        textAlign: 'left',
                        cursor: 'pointer',
                        font: 'inherit',
                        color: 'text.primary',
                        bgcolor: th.palette.mode === 'dark' ? '#1f2457' : '#eef0fb',
                        border: `2px solid ${th.palette.primary.main}`,
                        borderRadius: '20px 20px 20px 6px',
                        boxShadow: `0 8px 28px ${alpha(th.palette.primary.main, 0.25)}`,
                        transition: reduced ? 'none' : 'transform .18s, box-shadow .18s',
                        '&:hover, &:focus-visible': {
                            transform: reduced ? 'none' : 'translateY(-3px)',
                            boxShadow: `0 12px 36px ${alpha(th.palette.primary.main, 0.45)}`,
                        },
                        '&:focus-visible': { outline: `2px solid ${th.palette.text.primary}`, outlineOffset: 3 },
                        '@keyframes caret': { '50%': { opacity: 0 } },
                    })}
                >
                    {/* Untracked, so click reports show one name for this button, not each typed line. */}
                    <Box component="span" aria-hidden="true" className="ph-no-capture" sx={{ pointerEvents: 'none', fontSize: { xs: 17, md: 20 }, lineHeight: 1.4, minHeight: { xs: '2.8em', sm: '1.4em' } }}>
                        {typed}
                        <Box component="span" sx={{ display: 'inline-block', width: 8, height: '1em', ml: 0.25, verticalAlign: '-0.15em', bgcolor: 'primary.main', animation: reduced ? 'none' : 'caret 1s steps(1) infinite' }} />
                    </Box>
                    <Box
                        component="span"
                        aria-hidden="true"
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 2.5, py: 1.25, borderRadius: '999px', bgcolor: 'primary.main', color: 'primary.contrastText', fontSize: 16, fontWeight: 700 }}
                    >
                        <EditNote /> Write me a note
                    </Box>
                </Box>

                <Typography variant="body2" color="text.secondary" sx={{ mt: 4 }}>Or reach me directly</Typography>
                <Box
                    component="ul"
                    aria-label="Ways to reach me"
                    sx={{ listStyle: 'none', p: 0, m: 0, mt: 1, mb: 8, display: 'flex', flexWrap: 'wrap', gap: 1 }}
                >
                    {tiles.map((t) => (
                        <li key={t.label}>
                            <Tooltip title={t.value} arrow placement="top" componentsProps={{ tooltip: { sx: { fontFamily: FONT_MONO } } }}>
                                <Box
                                    component="a"
                                    href={t.href}
                                    target={t.external ? '_blank' : undefined}
                                    rel={t.external ? 'noopener noreferrer' : undefined}
                                    onMouseEnter={aim}
                                    onFocus={aim}
                                    onMouseLeave={() => setTarget(null)}
                                    onBlur={() => setTarget(null)}
                                    sx={(th) => ({
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 0.75,
                                        py: 0.75,
                                        px: 1.5,
                                        borderRadius: '999px',
                                        textDecoration: 'none',
                                        color: 'text.secondary',
                                        fontSize: 13,
                                        bgcolor: 'background.paper',
                                        border: `1px solid ${th.palette.divider}`,
                                        transition: reduced ? 'none' : 'color .18s, border-color .18s',
                                        '& svg': { fontSize: 16 },
                                        '&:hover, &:focus-visible': { color: 'text.primary', borderColor: 'primary.main' },
                                        '&:focus-visible': { outline: `2px solid ${th.palette.primary.main}`, outlineOffset: 2 },
                                    })}
                                >
                                    {t.icon}
                                    {t.label}
                                    <Box
                                        component="span"
                                        sx={{ display: 'none', fontFamily: FONT_MONO, fontSize: 11, overflowWrap: 'anywhere', '@media (hover: none)': { display: 'block' } }}
                                    >
                                        {softBreaks(t.value)}
                                    </Box>
                                </Box>
                            </Tooltip>
                        </li>
                    ))}
                </Box>
            </CardContent>
        </Card>
    );
};

export default ContactCard;
