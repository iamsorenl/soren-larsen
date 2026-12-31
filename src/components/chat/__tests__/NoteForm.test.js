import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import NoteForm from '../NoteForm';
import { sendNote } from '../chatApi';
import { track } from '../../../analytics';

jest.mock('../chatApi', () => ({ sendNote: jest.fn() }));
jest.mock('../../../analytics', () => ({ track: jest.fn() }));

const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

function renderForm() {
    return render(<ThemeProvider theme={createTheme()}><NoteForm /></ThemeProvider>);
}
function pick(who, what) {
    fireEvent.click(screen.getByText(who));
    what.forEach((name) => fireEvent.click(screen.getByRole('checkbox', { name })));
    click('Next');
}
function fillAll(message = '') {
    pick('Recruiter', ['Coffee or a chat', 'Someone to hire']);
    type(/^Message/, message);
    click('Next');
    type(/^Name/, 'Ada');
    type(/^Email/, 'ada@example.com');
}
const sent = () => screen.findByText('Sent. Soren will get back to you.');

beforeEach(() => { sendNote.mockReset(); track.mockReset(); });

test('walks the four steps and sends the answers with the message', async () => {
    sendNote.mockResolvedValue();
    renderForm();
    fillAll('  Nice site.  ');
    click('Send');
    await sent();
    expect(sendNote).toHaveBeenCalledTimes(1);
    expect(sendNote).toHaveBeenCalledWith({
        name: 'Ada',
        email: 'ada@example.com',
        message: 'I am: Recruiter\nLooking for: Someone to hire, Coffee or a chat\n\nNice site.',
    });
});

test('the message is optional', async () => {
    sendNote.mockResolvedValue();
    renderForm();
    fillAll();
    click('Send');
    await sent();
    expect(sendNote.mock.calls[0][0].message).toBe('I am: Recruiter\nLooking for: Someone to hire, Coffee or a chat');
});

// jsdom 16 does not block an invalid submit, so these check the field itself.
test.each([
    ['email', /^Email/, 'ada@example', 'ada@example.com'],
    ['phone', /^Phone number/, '555-01', '+1 (555) 010-0199'],
    ['link', /^Link/, 'linkedin', 'linkedin.com/in/ada'],
])('%s must look complete', (method, label, bad, good) => {
    renderForm();
    pick('Founder', ['Just saying hi']);
    click('Next');
    type(/^Best way/, method);
    expect(screen.getByLabelText(label)).toBeInvalid();
    type(label, bad);
    expect(screen.getByLabelText(label)).toBeInvalid();
    type(label, good);
    expect(screen.getByLabelText(label)).toBeValid();
});

test('a phone number goes in the message, and an email typed earlier is left out', async () => {
    sendNote.mockResolvedValue();
    renderForm();
    pick('Founder', ['Just saying hi']);
    click('Next');
    type(/^Email/, 'old@example.com');
    type(/^Best way/, 'phone');
    type(/^Phone number/, ' 555 010 0199 ');
    type(/^Name/, 'Ada');
    click('Send');
    await sent();
    expect(sendNote).toHaveBeenCalledWith({
        name: 'Ada',
        email: '',
        message: 'Reach me at: 555 010 0199\nI am: Founder\nLooking for: Just saying hi',
    });
});

test('tracking gets the steps and picks, never what the visitor typed', async () => {
    sendNote.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce();
    renderForm();
    fireEvent.click(screen.getByText('Other'));
    type(/^Your title/, 'SECRET title');
    click('Next');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Just saying hi' }));
    click('Next');
    type(/^Message/, 'SECRET message');
    click('Next');
    type(/^Name/, 'SECRET name');
    type(/^Best way/, 'link');
    type(/^Link/, 'SECRET.example.com');
    click('Send');
    await screen.findByText(/could not send/i);
    click('Send');
    await sent();
    expect(track.mock.calls).toEqual([
        ['note_step', { step: 1, question: 'Who are you?' }],
        ['note_step', { step: 2, question: 'What are you looking for?', who: 'Other' }],
        ['note_step', { step: 3, question: 'Anything to add?', looking_for: ['Just saying hi'] }],
        ['note_step', { step: 4, question: 'How can I reach you?' }],
        ['note_failed'],
        ['note_sent', { who: 'Other', looking_for: ['Just saying hi'], reach_by: 'link' }],
    ]);
    expect(JSON.stringify(track.mock.calls)).not.toContain('SECRET');
});

test('who and what each need a pick', () => {
    renderForm();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.click(screen.getByText('Founder'));
    expect(screen.getByText('2 of 4')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('Other asks for a title, and sends it in place of "Other"', async () => {
    sendNote.mockResolvedValue();
    renderForm();
    fireEvent.click(screen.getByText('Other'));
    expect(screen.getByText('1 of 4')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Your title/)).toHaveFocus();
    type(/^Your title/, '   ');
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    type(/^Your title/, ' Professor ');
    click('Next');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Just saying hi' }));
    click('Back');
    expect(screen.getByLabelText(/^Your title/)).toHaveValue(' Professor ');
    click('Next');
    click('Next');
    click('Next');
    type(/^Name/, 'Ada');
    type(/^Email/, 'ada@example.com');
    click('Send');
    await sent();
    expect(sendNote.mock.calls[0][0].message).toBe('I am: Professor\nLooking for: Just saying hi');
});

test('choosing by keyboard does not skip ahead', () => {
    renderForm();
    fireEvent.click(screen.getByRole('radio', { name: 'Recruiter' }));
    expect(screen.getByText('1 of 4')).toBeInTheDocument();
    click('Next');
    expect(screen.getByText('2 of 4')).toBeInTheDocument();
});

test('Back keeps answers, and focus moves to each new question', () => {
    renderForm();
    fillAll('Hello');
    expect(screen.getByText('How can I reach you?')).toHaveFocus();
    click('Back');
    expect(screen.getByLabelText(/^Message/)).toHaveValue('Hello');
    click('Back');
    expect(screen.getByRole('checkbox', { name: 'Someone to hire' })).toBeChecked();
    click('Back');
    expect(screen.getByRole('radio', { name: 'Recruiter' })).toBeChecked();
    expect(screen.getByText('Who are you?')).toHaveFocus();
    click('Next');
    click('Next');
    click('Next');
    expect(screen.getByLabelText(/^Email/)).toHaveValue('ada@example.com');
});

test('a rejected send keeps the answers and shows the contact buttons', async () => {
    sendNote.mockRejectedValue(new Error('x'));
    renderForm();
    fillAll('Hello');
    click('Send');
    expect(await screen.findByRole('link', { name: 'Email' })).toBeInTheDocument();
    expect(screen.getByText(/could not send/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveValue('ada@example.com');
});
