import React, { useEffect, useRef, useState } from 'react';
import { Bot, Mic, MicOff, Send, X, Volume2, VolumeX, Sparkles } from 'lucide-react';
import { supabase } from './lib/supabase';

const QUICK_PROMPTS = [
  'How do I book a companion?',
  'Open my bookings',
  'How do I update my profile?'
];

function getNavigationCommand(message) {
  const text = String(message || '').toLowerCase();
  const routes = [
    { words: ['booking', 'bookings', 'reservation', 'बुकिंग', 'बुकिंग्स'], tab: 'bookings', label: 'Bookings' },
    { words: ['profile', 'my account', 'account details', 'प्रोफ़ाइल', 'मेरा अकाउंट'], tab: 'profile', label: 'Profile' },
    { words: ['setting', 'settings', 'preferences', 'सेटिंग', 'सेटिंग्स'], tab: 'settings', label: 'Settings' },
    { words: ['feed', 'posts', 'social', 'फ़ीड', 'पोस्ट'], tab: 'feed', label: 'Feed' },
    { words: ['explore', 'companions', 'search companion', 'find companion', 'खोजें', 'कम्पैनियन', 'साथी'], tab: 'explore', label: 'Explore' },
    { words: ['chat', 'messages', 'inbox', 'चैट', 'संदेश'], tab: 'chat', label: 'Chat' }
  ];
  return routes.find((route) => route.words.some((word) => text.includes(word)));
}

export default function TimeMateAIAssistant({ user, onNavigate, onSearch, compactTop = false, language = 'en' }) {
  const isHindi = language === 'hi';
  const text = (en, hi) => isHindi ? hi : en;
  const quickPrompts = isHindi
    ? ['कम्पैनियन की बुकिंग कैसे करें?', 'मेरी बुकिंग खोलें', 'मेरी प्रोफ़ाइल कैसे अपडेट करें?']
    : QUICK_PROMPTS;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState('');
  const [messages, setMessages] = useState([]);
  const [position, setPosition] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('timemate-ai-position') || 'null');
      return saved && Number.isFinite(saved.right) && Number.isFinite(saved.bottom) ? { right: saved.right, bottom: saved.bottom } : { right: 20, bottom: 92 };
    } catch { return { right: 20, bottom: 92 }; }
  });
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (!user?.id) {
      setMessages([]);
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(`timemate-ai-chat-${user.id}`) || '[]');
      setMessages(Array.isArray(saved) ? saved.slice(-20) : []);
    } catch {
      setMessages([]);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    try {
      localStorage.setItem(`timemate-ai-chat-${user.id}`, JSON.stringify(messages.slice(-20)));
    } catch {
      // Chat remains available for this session if storage is unavailable.
    }
  }, [messages, user?.id]);

  useEffect(() => {
    try { localStorage.setItem('timemate-ai-position', JSON.stringify(position)); } catch { /* position remains for this session */ }
  }, [position]);

  useEffect(() => {
    function move(event) {
      if (!dragRef.current) return;
      const drag = dragRef.current;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (!drag.moved) return;
      setPosition({ right: Math.min(Math.max(8, window.innerWidth - 70), Math.max(8, drag.right - dx)), bottom: Math.min(Math.max(8, window.innerHeight - 60), Math.max(8, drag.bottom - dy)) });
    }
    function stop() {
      if (!dragRef.current) return;
      suppressClickRef.current = dragRef.current.moved;
      dragRef.current = null;
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); };
  }, []);

  function startDrag(event) {
    if (event.button !== undefined && event.button !== 0) return;
    dragRef.current = { x: event.clientX, y: event.clientY, right: position.right, bottom: position.bottom, moved: false };
  }

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, open, busy]);

  useEffect(() => () => {
    try { recognitionRef.current?.stop(); } catch { /* no active recognition */ }
  }, []);

  function speak(text) {
    if (!('speechSynthesis' in window) || !text) {
      setNotice(text('Voice playback is not supported in this browser.','इस ब्राउज़र में आवाज़ सुनाने की सुविधा उपलब्ध नहीं है।'));
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = /[\u0900-\u097F]/.test(text) ? 'hi-IN' : 'en-IN';
    utterance.rate = 1;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  function startVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setNotice(text('Voice input is not supported in this browser. Please use Chrome or type your message.','इस ब्राउज़र में आवाज़ से लिखने की सुविधा नहीं है। Chrome इस्तेमाल करें या संदेश टाइप करें।'));
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || '';
      setDraft((current) => current ? `${current} ${spoken}` : spoken);
      setNotice(text('Voice message captured. Press Send when ready.','आवाज़ से संदेश लिख लिया गया है। तैयार होने पर भेजें।'));
    };
    recognition.onerror = () => setNotice(text('Microphone could not hear you. Check microphone permission and try again.','माइक्रोफ़ोन आपकी आवाज़ नहीं सुन पाया। अनुमति जाँचकर फिर कोशिश करें।'));
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setNotice(text('Listening… Speak now.','सुन रहा हूँ… अब बोलें।'));
    setListening(true);
    try { recognition.start(); } catch { setListening(false); setNotice(text('Could not start the microphone. Please try again.','माइक्रोफ़ोन शुरू नहीं हो सका। फिर कोशिश करें।')); }
  }

  async function sendMessage(value = draft) {
    const message = String(value || '').trim();
    if (!message || busy) return;
    if (!user?.id) {
      setNotice(text('Please sign in to use your personal AI assistant.','अपने AI सहायक का उपयोग करने के लिए लॉगिन करें।'));
      return;
    }
    const nextMessages = [...messages, { role: 'user', content: message, at: new Date().toISOString() }].slice(-20);
    setMessages(nextMessages);
    setDraft('');
    setNotice('');
    setBusy(true);

    const navigation = getNavigationCommand(message);
    if (navigation && /\b(open|go to|show|take me|kholo|dikhao|jao)\b|खोल|दिखा|जाओ/i.test(message)) {
      onNavigate?.(navigation.tab);
      const hindiLabels = { bookings: 'बुकिंग', profile: 'प्रोफ़ाइल', settings: 'सेटिंग्स', feed: 'फ़ीड', explore: 'खोज', chat: 'चैट' };
      const reply = language === 'hi' ? `${hindiLabels[navigation.tab]} पेज आपके लिए खोल दिया है। आप वहीं से आगे बढ़ सकते हैं।` : `Opening ${navigation.label} for you. You can continue from that page.`;
      setMessages((current) => [...current, { role: 'assistant', content: reply, at: new Date().toISOString() }].slice(-20));
      setBusy(false);
      return;
    }

    const searchMatch = message.match(/(?:search|find|look for|dhundo|ढूंढो|ढूँढो|खोजो|खोजें)\s+(.+)/i);
    if (searchMatch && onSearch) {
      onSearch(searchMatch[1].trim());
      onNavigate?.('explore');
      const reply = language === 'hi' ? `मैंने खोज पेज खोलकर यह खोजा: ${searchMatch[1].trim()}।` : `I opened Explore and searched for: ${searchMatch[1].trim()}.`;
      setMessages((current) => [...current, { role: 'assistant', content: reply, at: new Date().toISOString() }].slice(-20));
      setBusy(false);
      return;
    }

    try {
      const { data, error } = await supabase.functions.invoke('timemate-ai', {
        body: {
          message: language === 'hi' ? `कृपया हिंदी में जवाब दें। उपयोगकर्ता का प्रश्न: ${message}` : message,
          language,
          history: nextMessages.slice(-9).map(({ role, content }) => ({ role, content }))
        }
      });
      if (error) throw error;
      const reply = String(data?.reply || (language === 'hi' ? 'मैं जवाब तैयार नहीं कर पाया। कृपया फिर प्रयास करें।' : 'I could not prepare an answer. Please try again.')).slice(0, 5000);
      setMessages((current) => [...current, { role: 'assistant', content: reply, at: new Date().toISOString() }].slice(-20));
      // Voice playback is manual only: users tap the speaker button when they want audio.
    } catch (error) {
      const reply = error?.message?.includes('Failed to send')
        ? 'AI service is not connected yet. Please ask the TimeMate Owner to finish AI setup.'
        : `I could not connect right now. ${error?.message || 'Please try again shortly.'}`;
      setMessages((current) => [...current, { role: 'assistant', content: reply, at: new Date().toISOString() }].slice(-20));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {open && (
        <section className="tm-ai-panel" aria-label={text('TimeMate AI Assistant','TimeMate AI सहायक')} style={compactTop ? { right: "12px", top: "68px", bottom: "auto" } : { right: position.right + "px", bottom: (position.bottom + 62) + "px" }}>
          <header className="tm-ai-header" onPointerDown={startDrag} style={{ touchAction: "none", cursor: "move" }}>
            <div className="tm-ai-avatar"><Bot size={21} /></div>
            <div className="tm-ai-heading">
              <strong>TimeMate AI</strong>
              <span><i /> {text('Your app guide','आपका ऐप सहायक')}</span>
            </div>
            <button type="button" className="tm-ai-header-icon" title={speaking ? text('Stop speaking','आवाज़ बंद करें') : text('Read latest reply aloud','नवीनतम जवाब सुनें')} onClick={() => {
              if (speaking) stopSpeaking();
              else {
                const latestReply = [...messages].reverse().find((item) => item.role === 'assistant');
                if (latestReply) speak(latestReply.content);
                else setNotice(text('There is no AI reply to read yet.','अभी सुनाने के लिए कोई AI जवाब नहीं है।'));
              }
            }}>
              {speaking ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button type="button" className="tm-ai-header-icon" title={text('Close assistant','सहायक बंद करें')} onClick={() => { stopSpeaking(); setOpen(false); }}><X size={19} /></button>
          </header>

          <div className="tm-ai-messages" ref={scrollRef}>
            {messages.length === 0 && (
              <div className="tm-ai-welcome">
                <div className="tm-ai-welcome-icon"><Sparkles size={23} /></div>
                <h3>{text('Hello! I’m your TimeMate AI.','नमस्ते! मैं आपका TimeMate AI हूँ।')}</h3>
                <p>{text('Ask me how to use TimeMate. You can type or use the microphone.','TimeMate इस्तेमाल करने के बारे में पूछें। आप टाइप कर सकते हैं या माइक्रोफ़ोन से बोल सकते हैं।')}</p>
                <div className="tm-ai-quick-prompts">
                  {quickPrompts.map((prompt) => <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>{prompt}</button>)}
                </div>
              </div>
            )}
            {messages.map((item, index) => (
              <div className={`tm-ai-message tm-ai-${item.role}`} key={`${item.at || index}-${index}`}>
                <span>{item.content}</span>
                {item.role === 'assistant' && (
                  <button type="button" className="tm-ai-read-button" title={text('Read this reply aloud','यह जवाब सुनें')} aria-label={text('Read this reply aloud','यह जवाब सुनें')} onClick={() => speak(item.content)}>
                    <Volume2 size={15} />
                  </button>
                )}
              </div>
            ))}
            {busy && <div className="tm-ai-message tm-ai-assistant"><span className="tm-ai-typing">{text('Thinking…','सोच रहा हूँ…')}</span></div>}
          </div>

          {notice && <div className="tm-ai-notice">{notice}</div>}
          <form className="tm-ai-composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
            <button type="button" className={`tm-ai-mic ${listening ? 'is-listening' : ''}`} title={text('Speak to TimeMate AI','TimeMate AI से बोलें')} onClick={listening ? () => recognitionRef.current?.stop() : startVoiceInput}>
              {listening ? <MicOff size={19} /> : <Mic size={19} />}
            </button>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={text('Ask TimeMate anything…','TimeMate से कुछ भी पूछें…')} maxLength={1200} />
            <button type="submit" className="tm-ai-send" disabled={!draft.trim() || busy} title={text('Send message','संदेश भेजें')}><Send size={18} /></button>
          </form>
          <div className="tm-ai-footer">{text('AI answers may be imperfect. Sensitive actions always need confirmation.','AI के जवाब हमेशा सही हों, यह ज़रूरी नहीं। संवेदनशील कार्रवाइयों के लिए पुष्टि आवश्यक है।')}</div>
        </section>
      )}
      <button type="button" className={`tm-ai-launcher ${compactTop ? 'tm-ai-launcher-top' : ''} ${open ? 'is-open' : ''}`} onPointerDown={compactTop ? undefined : startDrag} onClick={() => { if (suppressClickRef.current) { suppressClickRef.current = false; return; } setOpen((value) => !value); }} style={compactTop ? undefined : { right: position.right + "px", bottom: position.bottom + "px", touchAction: "none", cursor: "move" }} aria-label={text('Open TimeMate AI Assistant','TimeMate AI सहायक खोलें')} title={text('TimeMate AI Assistant','TimeMate AI सहायक')}>
        {open ? <X size={24} /> : <><Bot size={23} /><span>{text('AI Help','AI सहायता')}</span></>}
      </button>
    </>
  );
}
