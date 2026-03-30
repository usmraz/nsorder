
import React, { useState, useRef, useCallback } from 'react';
import { GoogleGenAI, Modality, Type, LiveServerMessage } from '@google/genai';
import { Mic, MicOff, Loader2, X, AlertCircle } from 'lucide-react';
import { Product } from '../types';

// Manual base64 decoding
function decode(base64: string) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
  return bytes;
}

// Manual base64 encoding
function encode(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

// Custom PCM decoding
async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
  }
  return buffer;
}

const VoiceAssistant: React.FC<{ products: Product[], onAddItems: (items: any[]) => string }> = ({ products, onAddItems }) => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [status, setStatus] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  const audioContextInRef = useRef<AudioContext | null>(null);
  const audioContextOutRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const streamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

  const stopSession = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    scriptProcessorRef.current?.disconnect();
    audioContextInRef.current?.close();
    audioContextOutRef.current?.close();
    sourcesRef.current.forEach(s => { try { s.stop(); } catch (e) {} });
    sourcesRef.current.clear();
    setIsActive(false); setIsConnecting(false); setStatus('');
  }, []);

  const startSession = async () => {
    if (isConnecting) return;
    setIsConnecting(true); setErrorMessage(null); setStatus('Starting...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, sampleRate: 16000 } });
      streamRef.current = stream;

      const audioCtxIn = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      const audioCtxOut = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      audioContextInRef.current = audioCtxIn; audioContextOutRef.current = audioCtxOut;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const productList = products.slice(0, 80).map(p => `${p.name} (${p.code})`).join(', ');

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: `You are the Naya Sawera Voice Ordering Assistant. Products: ${productList}. Confidently confirm added items. Use add_to_order tool.`,
          tools: [{
            functionDeclarations: [{
              name: 'add_to_order',
              parameters: {
                type: Type.OBJECT,
                properties: { items: { type: Type.ARRAY, items: { type: Type.OBJECT, properties: { codeOrName: { type: Type.STRING }, quantity: { type: Type.NUMBER } }, required: ['codeOrName', 'quantity'] } } },
                required: ['items']
              }
            }]
          }]
        },
        callbacks: {
          onopen: () => {
            setIsConnecting(false); setIsActive(true); setStatus('Listening');
            const source = audioContextInRef.current!.createMediaStreamSource(streamRef.current!);
            const scriptProcessor = audioContextInRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;
            scriptProcessor.onaudioprocess = (e) => {
              const input = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(input.length);
              for (let i = 0; i < input.length; i++) int16[i] = input[i] * 32768;
              sessionPromise.then(s => s.sendRealtimeInput({ media: { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' } }));
            };
            source.connect(scriptProcessor); scriptProcessor.connect(audioContextInRef.current!.destination);
          },
          onmessage: async (message) => {
            if (message.toolCall) {
              for (const fc of message.toolCall.functionCalls) {
                const result = onAddItems(fc.args.items);
                sessionPromise.then(s => s.sendToolResponse({ functionResponses: { id: fc.id, name: fc.name, response: { result } } }));
              }
            }
            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio && audioContextOutRef.current) {
              const buffer = await decodeAudioData(decode(base64Audio), audioContextOutRef.current, 24000, 1);
              const src = audioContextOutRef.current.createBufferSource();
              src.buffer = buffer; src.connect(audioContextOutRef.current.destination);
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, audioContextOutRef.current.currentTime);
              src.start(nextStartTimeRef.current); nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(src); src.onended = () => sourcesRef.current.delete(src);
            }
          },
          onerror: () => { setErrorMessage('Connection error.'); stopSession(); },
          onclose: () => stopSession()
        }
      });
    } catch (e) { setErrorMessage('Mic failed.'); stopSession(); }
  };

  return (
    <div className="fixed bottom-20 right-4 z-[60]">
      {(isActive || isConnecting || errorMessage) && (
        <div className="absolute bottom-16 right-0 w-48 bg-slate-900 text-white p-3 rounded-2xl shadow-2xl border border-white/10 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex justify-between items-center mb-2">
            <span className="text-[8px] font-black uppercase text-[#F9E219]">NS Voice</span>
            <button onClick={() => { stopSession(); setErrorMessage(null); }}><X size={12} /></button>
          </div>
          {errorMessage ? (
            <p className="text-[8px] font-bold text-red-400">{errorMessage}</p>
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex gap-0.5 h-4 items-center flex-1">
                {[1,2,3,4].map(i => <div key={i} className={`w-1 bg-[#F9E219] rounded-full ${isActive ? 'animate-pulse' : 'h-1'}`} style={{ height: isActive ? `${40 + Math.random() * 60}%` : '4px' }}></div>)}
              </div>
              <span className="text-[8px] font-black uppercase tracking-tighter">{status}</span>
            </div>
          )}
        </div>
      )}
      <button onClick={isActive ? stopSession : startSession} className={`w-14 h-14 rounded-full flex items-center justify-center shadow-xl active:scale-90 relative ${isActive ? 'bg-red-500' : 'bg-[#7A2B83] border-2 border-[#F9E219]/40'}`}>
        {isConnecting ? <Loader2 className="animate-spin" size={20} /> : isActive ? <MicOff size={20} /> : <Mic size={20} className="text-white" />}
      </button>
    </div>
  );
};

export default VoiceAssistant;
