import { Landmark, Scale, ExternalLink, PhoneCall, HeartHandshake } from 'lucide-react';

/**
 * Sarkari Yojna + Mahila Adhikar — the empowerment half Pink Shakti
 * gets right: a safety app should also tell women what the state
 * already owes them. Every scheme below is a real Government of
 * India programme; each card links to the official portal where the
 * current rules and application steps live (amounts and rules change,
 * so the cards describe purpose and eligibility, and the official
 * site carries the latest figures).
 */

const WCD = 'https://wcd.nic.in';
const INDIA_GOV = 'https://www.india.gov.in';

const SCHEMES = [
  {
    name: 'One Stop Centre (Sakhi)',
    what: 'Ek hi jagah par police sahayata, ilaaj, kanooni salah, counselling aur asthayi aashray — hinsa se prabhavit mahilaon ke liye, har jile me.',
    who: 'Koi bhi mahila jo hinsa ya sankat me ho',
    link: WCD
  },
  {
    name: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
    what: 'Pehle jeevit bacche ke janm par garbhavati aur stanpan karane wali mataon ko kishton me aarthik sahayata, taaki aaram aur poshan mil sake.',
    who: 'Garbhavati / stanpan karane wali mahilayein',
    link: 'https://pmmvy.wcd.gov.in'
  },
  {
    name: 'Beti Bachao Beti Padhao',
    what: 'Balika ke janm, shiksha aur suraksha ko badhava dene wala rashtriya abhiyan — jila star par task force aur jagrukta karyakram.',
    who: 'Balikayein aur unke parivar',
    link: WCD
  },
  {
    name: 'Sukanya Samriddhi Yojana',
    what: 'Balika ke naam par chhoti bachat yojna — bank ya dakghar me khata khulta hai, byaj aur kar labh ke saath bhavishya ke liye surakshit bachat.',
    who: '10 varsh se kam aayu ki balika ke abhibhavak',
    link: INDIA_GOV
  },
  {
    name: 'Swadhar Greh',
    what: 'Kathin paristhitiyon me jee rahi mahilaon ke liye aashray, bhojan, ilaaj aur vyavasayik prashikshan, taaki wo samman ke saath phir khadi ho saken.',
    who: 'Sankatgrast / besahara mahilayein',
    link: WCD
  },
  {
    name: 'Ujjwala Yojana (WCD)',
    what: 'Taskari (trafficking) ki roktham aur peedit mahilaon ke bachaav, punarvas aur samaaj me phir se sthapan ke liye samarpit yojna.',
    who: 'Taskari se prabhavit mahilayein',
    link: WCD
  },
  {
    name: 'Working Women Hostel',
    what: 'Kaamkaji mahilaon ke liye surakshit aur kifayati aawas, bacchon ke liye day-care suvidha ke saath — ghar se door kaam karne walon ke liye.',
    who: 'Kaamkaji mahilayein',
    link: WCD
  },
  {
    name: 'Mahila Shakti Kendra',
    what: 'Gaon aur block star par mahila sashaktikaran ka kendra — yojnaon ki jaankari, kaushal prashikshan aur samudaik jagrukta ek hi jagah.',
    who: 'Gramin mahilayein',
    link: WCD
  },
  {
    name: 'Stand-Up India',
    what: 'Mahila udyamiyon ko apna vyavasay (greenfield enterprise) shuru karne ke liye bank loan ki suvidha — har bank shakha se kam se kam ek mahila udyami ka lakshya.',
    who: 'Vyavasay shuru karne ki ichhuk mahilayein (SC/ST sahit)',
    link: 'https://www.standupmitra.in'
  },
  {
    name: 'Mahila E-Haat',
    what: 'Mahila udyamiyon aur svayam sahayata samoohon ke liye online bazaar — apne utpaad seedhe graahakon ko bechne ka manch.',
    who: 'Mahila udyami / SHG sadasya',
    link: WCD
  }
];

const RIGHTS = [
  {
    title: 'Zero FIR ka adhikar',
    text: 'Apradh kisi bhi jagah hua ho, FIR kisi bhi najdeeki thane me darj karayi ja sakti hai. Thana kshetra ka bahana karke FIR se mana nahi kar sakta — baad me case sahi thane ko bheja jata hai.'
  },
  {
    title: 'Giraftari ke niyam',
    text: 'Aam taur par mahila ko sooryast ke baad aur sooryoday se pehle giraftar nahi kiya ja sakta. Giraftari ke samay mahila police karmi ki upasthiti aur karan batana anivarya hai.'
  },
  {
    title: 'Gharelu Hinsa Adhiniyam, 2005',
    text: 'Ghar ke andar maar-peet, gaali-galauj, aarthik shoshan ya zabardasti par suraksha aadesh, usi ghar me rehne ka adhikar aur aarthik rahat — shaadi-shuda ho ya na ho, adhikar sabko hai.'
  },
  {
    title: 'Karyasthal par suraksha (POSH Act, 2013)',
    text: 'Har karyasthal par yaun shoshan ki shikayat ke liye Samiti (ICC) hona zaroori hai. Shikayat gupt rehti hai aur shikayat karne par badle ki karwayi kanoonan apradh hai.'
  },
  {
    title: 'Muft kanooni sahayata',
    text: 'Har mahila ko Jila Vidhi Seva Pradhikaran (DLSA) aur NALSA ke madhyam se muft vakil aur kanooni salah ka adhikar hai — paisa na hona nyay se vanchit rehne ka karan nahi hai.'
  },
  {
    title: 'Muft ilaaj ka adhikar',
    text: 'Hamle ya yaun hinsa ki peedit ko sarkari aur niji aspatal me turant muft prathamik ilaaj milna kanooni adhikar hai. Asptaal ilaaj se mana nahi kar sakta, pehle ilaaj phir kagazi karwayi.'
  }
];

const HELPLINES = [
  { label: 'Emergency', number: '112' },
  { label: 'Women Helpline', number: '181' },
  { label: 'Police', number: '1091' },
  { label: 'Child Helpline', number: '1098' }
];

const cardStyle = { background: 'var(--bg-surface)', border: '1px solid var(--border-color)' };

export default function SchemesRightsPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-10 pb-16 space-y-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl" style={{ background: 'rgba(217,70,239,0.12)', border: '1px solid rgba(217,70,239,0.35)' }}>
          <HeartHandshake className="w-7 h-7 text-fuchsia-400" />
        </span>
        <h1 className="text-2xl md:text-3xl font-extrabold mt-4" style={{ color: 'var(--text-primary)' }}>
          Sarkari Yojna aur Mahila Adhikar
        </h1>
        <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          Suraksha sirf SOS nahi hai — jo suvidhaein aur adhikar kanoon pehle se deta hai, unki jaankari bhi suraksha hai.
          Har yojna ke saath uski sarkari website ka link diya hai, wahi se taaza niyam aur aavedan ki prakriya dekho.
        </p>
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        {HELPLINES.map((h) => (
          <a
            key={h.number}
            href={`tel:${h.number}`}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-bold"
            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)', color: '#f87171' }}
          >
            <PhoneCall className="w-4 h-4" /> {h.label}: {h.number}
          </a>
        ))}
      </div>

      <section>
        <h2 className="text-xl font-extrabold flex items-center gap-2 mb-5" style={{ color: 'var(--text-primary)' }}>
          <Landmark className="w-5 h-5 text-fuchsia-400" /> Sarkari Yojnayein
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SCHEMES.map((s) => (
            <article key={s.name} className="rounded-3xl p-5 flex flex-col gap-2.5" style={cardStyle}>
              <h3 className="font-bold text-[15px]" style={{ color: 'var(--text-primary)' }}>{s.name}</h3>
              <p className="text-sm leading-relaxed flex-1" style={{ color: 'var(--text-secondary)' }}>{s.what}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text-secondary)' }}>Kiske liye:</strong> {s.who}
              </p>
              <a
                href={s.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300 mt-1"
              >
                Sarkari website par dekho <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-extrabold flex items-center gap-2 mb-5" style={{ color: 'var(--text-primary)' }}>
          <Scale className="w-5 h-5 text-fuchsia-400" /> Apne Adhikar Jaano
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {RIGHTS.map((r) => (
            <article key={r.title} className="rounded-3xl p-5" style={cardStyle}>
              <h3 className="font-bold text-[15px]" style={{ color: 'var(--text-primary)' }}>{r.title}</h3>
              <p className="text-sm leading-relaxed mt-2" style={{ color: 'var(--text-secondary)' }}>{r.text}</p>
            </article>
          ))}
        </div>
        <p className="text-[11px] mt-5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Ye jaankari aam samajh ke liye hai, kanooni salah nahi. Apne mamle ke liye DLSA/NALSA se muft salah lo ya kisi vakil se milo.
          Yojnaon ke niyam aur rakam samay ke saath badalte hain — aavedan se pehle sarkari website par taaza vivaran zaroor dekho.
        </p>
      </section>
    </div>
  );
}
