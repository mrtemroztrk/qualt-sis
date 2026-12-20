import { useSyncExternalStore } from 'react';
import { storage } from '../utils/storage.js';
import translations from './tr.json';

const saved = storage('qualt-language');
let current = saved === 'tr' || saved === 'en' ? saved : navigator.language.startsWith('tr') ? 'tr' : 'en';
document.documentElement.lang = current;
const listeners = new Set();

export function changeLanguage() {
  current = current === 'en' ? 'tr' : 'en';
  document.documentElement.lang = current;
  storage('qualt-language', current);
  listeners.forEach(render => render());
}

function listen(render) {
  listeners.add(render);
  return () => listeners.delete(render);
}

export const language = () => current;
export const locale = () => current === 'tr' ? 'tr-TR' : 'en-GB';
export const useLanguage = () => useSyncExternalStore(listen, language);
export const text = (en, tr) => current === 'tr' ? tr : en;

// Translate only UI labels. Course names, messages and other user content stay untouched.
export function t(label) {
  if (current !== 'tr' || typeof label !== 'string') return label;
  const key = label.trim().replace(/\s+/g, ' ');
  return Object.hasOwn(translations, key) ? label.replace(label.trim(), () => translations[key]) : label;
}

export function notice(message) {
  if (current !== 'tr' || !message) return message;
  return message.split(' · ').map(part => t(part)
    .replace(/^(.+) has a published grade\.$/, '$1 notu yayımlandı.')
    .replace(/^(.+) starts within 24 hours\.$/, '$1 sınavına 24 saatten az kaldı.')
    .replace(/^Your booking for (.+) starts within 30 minutes\.$/, '$1 rezervasyonun 30 dakika içinde başlıyor.')
    .replace('Open your revision plan to see topics to revisit this week.', 'Bu hafta çalışacağın konular için tekrar planını aç.')
    .replace(/^You have (.+) within 24 hours\.$/, '24 saat içinde $1 sınavın var.')
    .replace(/^Registration for (.+) closes within 48 hours\.$/, '$1 için kayıt süresi 48 saat içinde doluyor.')
    .replace(/^The outcome report for (.+) is ready\.$/, '$1 çıktı raporu hazır.')
    .replace(/(\d+) pending reviews?/, '$1 bekleyen değerlendirme')
    .replace('has no assessment.', 'için değerlendirme tanımlanmamış.')
    .replace('has no active program outcome.', 'için etkin program çıktısı yok.')
    .replace('has no active learning outcome linked to it.', 'ile ilişkili etkin öğrenim çıktısı yok.')
    .replace('This week', 'Bu hafta')
    .replace(/(\d+) upcoming events?/, '$1 yaklaşan etkinlik')
    .replace('Open your weekly digest.', 'Haftalık özetini aç.')
    .replace('Check class revision priorities before the assessment.', 'Sınav öncesi sınıfın tekrar önceliklerini incele.')
    .replace('is below target. Review your published assessments.', 'hedefin altında. Açıklanan notlarını incele.')
    .replace('needs attention. Review your published assessments.', 'dikkat gerektiriyor. Açıklanan notlarını incele.')
    .replace('Your registration was approved. Check your schedule.', 'Ders kaydın onaylandı. Programını kontrol et.')
    .replace('Registration closes', 'Kayıt kapanışı').replace('Seat offer expires', 'Teklif sona eriyor')
    .replace(/(\d{4}) (Fall|Spring|Summer)/g, (_, year, season) => year + ' ' + t(season))).join(' · ');
}
