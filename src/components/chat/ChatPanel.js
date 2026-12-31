import React, { useEffect, useRef, useState } from 'react';
import { Box, IconButton, TextField, Typography, useMediaQuery, useTheme } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SendIcon from '@mui/icons-material/Send';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import Tooltip from '@mui/material/Tooltip';
import ChatMessage, { chatCursorBlinkStyles } from './ChatMessage';
import SuggestedPrompts from './SuggestedPrompts';
import { ERROR_COPY, rateLimitedCopy } from './chatConfig';
import { TURNSTILE_SLOT_ID } from './turnstile';

// A streamed message must be within this many pixels of the bottom for the
// panel to keep auto-scrolling. If the user has scrolled up to read earlier
// history, new tokens no longer yank them back down.
const NEAR_BOTTOM_PX = 80;

function ChatPanel({ open, onClose, chat }) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const inputRef = useRef(null);
    const scrollRef = useRef(null);
    const nearBottomRef = useRef(true);
    const [draft, setDraft] = useState('');

    useEffect(() => {
        if (open && inputRef.current) inputRef.current.focus();
    }, [open]);

    useEffect(() => {
        const el = scrollRef.current;
        if (el && nearBottomRef.current) {
            el.scrollTop = el.scrollHeight;
        }
    }, [chat.messages, chat.status]);

    const handleScroll = () => {
        const el = scrollRef.current;
        if (!el) return;
        nearBottomRef.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    };

    useEffect(() => {
        if (!open) return undefined;
        const handler = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [open, onClose]);

    if (!open) return null;

    const submit = () => {
        if (!draft.trim() || chat.status === 'streaming') return;
        chat.send(draft);
        setDraft('');
    };

    const onSelectPrompt = (text) => {
        chat.send(text);
    };

    const panelSx = isMobile
        ? {
            position: 'fixed',
            inset: 'auto 0 0 0',
            height: '85vh',
            borderRadius: '16px 16px 0 0',
            zIndex: theme.zIndex.modal,
        }
        : {
            position: 'fixed',
            bottom: 88,
            right: 16,
            width: 380,
            height: 560,
            borderRadius: 2,
            zIndex: theme.zIndex.modal,
        };

    return (
        <>
            {chatCursorBlinkStyles}
            {isMobile && (
                <Box
                    onClick={onClose}
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        bgcolor: 'rgba(0,0,0,0.5)',
                        zIndex: theme.zIndex.modal - 1,
                    }}
                />
            )}
            <Box
                className="ph-no-capture" // keeps chat and form text out of click tracking
                role="dialog"
                aria-label="Soren's Assistant"
                sx={{
                    ...panelSx,
                    bgcolor: theme.palette.background.paper,
                    boxShadow: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1, borderBottom: `1px solid ${theme.palette.divider}` }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Soren's Assistant</Typography>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Tooltip title="Clear chat">
                            <span>
                                <IconButton
                                    size="small"
                                    onClick={chat.reset}
                                    disabled={chat.messages.length === 0 && chat.status !== 'tooLarge'}
                                    aria-label="Clear chat"
                                >
                                    <DeleteOutlineIcon />
                                </IconButton>
                            </span>
                        </Tooltip>
                        <IconButton size="small" onClick={onClose} aria-label="Close chat"><CloseIcon /></IconButton>
                    </Box>
                </Box>

                <Box
                    ref={scrollRef}
                    onScroll={handleScroll}
                    role="log"
                    aria-live="polite"
                    aria-relevant="additions text"
                    aria-label="Conversation"
                    sx={{ flex: 1, overflowY: 'auto', px: 1.5, py: 1 }}
                >
                    {chat.messages.length === 0 ? (
                        <SuggestedPrompts onSelect={onSelectPrompt} />
                    ) : (
                        chat.messages.map((m, i) => (
                            <ChatMessage
                                key={m.id ?? i}
                                role={m.role}
                                content={m.content}
                                action={m.action}
                                onNavigate={onClose}
                                isStreaming={chat.status === 'streaming' && i === chat.messages.length - 1 && m.role === 'assistant'}
                            />
                        ))
                    )}
                    {chat.status === 'rateLimited' && (
                        <ChatMessage role="assistant" content={rateLimitedCopy(chat.retryAfterSec)} isStreaming={false} />
                    )}
                    {chat.status === 'serviceBusy' && (
                        <ChatMessage role="assistant" content={ERROR_COPY.serviceBusy} isStreaming={false} />
                    )}
                    {chat.status === 'serviceCapacity' && (
                        <ChatMessage role="assistant" content={ERROR_COPY.serviceCapacity} isStreaming={false} />
                    )}
                    {chat.status === 'tooLarge' && (
                        <ChatMessage role="assistant" content={ERROR_COPY.tooLarge} isStreaming={false} />
                    )}
                </Box>

                {(chat.status === 'error') && (
                    <Box sx={{ px: 2, py: 1, bgcolor: theme.palette.error.main, color: theme.palette.error.contrastText }}>
                        <Typography variant="caption">
                            {ERROR_COPY[chat.errorKind] || ERROR_COPY.network}
                        </Typography>
                    </Box>
                )}

                {/* Turnstile bot check renders here; empty unless Cloudflare wants a click. */}
                <Box id={TURNSTILE_SLOT_ID} sx={{ display: 'flex', justifyContent: 'center' }} />

                <Box sx={{ display: 'flex', gap: 1, p: 1, borderTop: `1px solid ${theme.palette.divider}` }}>
                    <TextField
                        inputRef={inputRef}
                        fullWidth
                        size="small"
                        inputProps={{ 'aria-label': "Ask about Soren's experience" }}
                        placeholder="Ask about Soren's experience..."
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                submit();
                            }
                        }}
                        disabled={chat.status === 'streaming'}
                    />
                    <IconButton color="primary" onClick={submit} disabled={!draft.trim() || chat.status === 'streaming'} aria-label="Send">
                        <SendIcon />
                    </IconButton>
                </Box>
            </Box>
        </>
    );
}

export default ChatPanel;
