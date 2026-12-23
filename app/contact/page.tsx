import { Breadcrumbs } from '@/components/ui';
import { site, stores } from '@/data/site';
import { ContactActions, PhoneIcon } from '@/components/ContactCTA';
import { telHref } from '@/lib/tel';

export const metadata = {
  title: '写真相談・お問い合わせ',
  description: '公式LINEで愛車の写真を送るだけで、THE REVENANT（日立店・鉾田店）へ相談できます。' + (site.showPhone ? 'お電話でも受け付けています。' : ''),
  alternates: { canonical: '/contact' },
};

// LINEで送ってもらうと案内しやすい内容（旧フォームの項目）
const checklist = [
  'ご希望の店舗（日立店／鉾田店）',
  '車種・年式（新車か経年車か）',
  '気になる部分の写真（全体と近くの2枚あると分かりやすいです）',
  '気になっていること（傷・くすみ・水シミなど）',
  'ご希望のメニュー（決まっていなくても大丈夫です）',
];

export default function Contact() {
  return (
    <main>
      <Breadcrumbs items={[{ name: 'お問い合わせ', path: '/contact' }]} />
      <section className="section">
        <div className="container">
        <div className="grid gap-10 md:grid-cols-[1fr_1fr]">
          <div>
            <p className="eyebrow">Contact</p>
            <h1 className="mt-3 text-4xl font-black">写真相談・お問い合わせ</h1>
            <p className="lead mt-5">公式LINEなら、気になる所の写真を送るだけで気軽にご相談いただけます。{site.showPhone && 'お急ぎの方はお電話でもどうぞ。'}</p>
            <div className="mt-6"><ContactActions compact /></div>
            <div className="card mt-8 p-6">
              <h2 className="text-xl font-black">LINEで送っていただきたい内容</h2>
              <ul className="contact-checklist mt-4">
                {checklist.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <p className="mt-4 text-sm font-bold">分かる範囲で大丈夫です。写真だけ送っていただいても構いません。</p>
            </div>
          </div>
          <div className="grid content-start gap-5">
            {stores.map((s) => (
              <div className="card p-6" key={s.id}>
                <h2 className="text-2xl font-black">{s.name}</h2>
                <dl className="contact-store mt-4">
                  <dt>住所</dt><dd>{s.address}</dd>
                  <dt>営業時間</dt><dd>{s.hours}</dd>
                  <dt>定休日</dt><dd>{s.closed}</dd>
                </dl>
                {site.showPhone && (
                  <a className="btn btn-sub mt-5" href={telHref(s.phone)}><PhoneIcon />{s.phone}</a>
                )}
              </div>
            ))}
          </div>
        </div>
        </div>
      </section>
    </main>
  );
}
