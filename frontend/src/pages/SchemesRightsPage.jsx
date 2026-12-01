import { Landmark, Scale, ExternalLink, PhoneCall, HeartHandshake } from 'lucide-react';
import { useTranslation } from '../context/i18nContext';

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

const SCHEMES_EN = [
  {
    name: 'One Stop Centre (Sakhi)',
    what: 'Police help, medical care, legal advice, counselling and short-term shelter in one place — for women affected by violence, in every district.',
    who: 'Any woman in violence or crisis',
    link: WCD
  },
  {
    name: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
    what: 'Financial support in instalments to pregnant and breastfeeding mothers on the birth of the first living child, so they can rest and eat well.',
    who: 'Pregnant / breastfeeding women',
    link: 'https://pmmvy.wcd.gov.in'
  },
  {
    name: 'Beti Bachao Beti Padhao',
    what: 'A national campaign for the birth, education and safety of the girl child — district task forces and awareness programmes.',
    who: 'Girl children and their families',
    link: WCD
  },
  {
    name: 'Sukanya Samriddhi Yojana',
    what: 'A small savings scheme in a girl child\'s name — an account at a bank or post office that grows with interest and tax benefits for her future.',
    who: 'Guardians of a girl below 10 years',
    link: INDIA_GOV
  },
  {
    name: 'Swadhar Greh',
    what: 'Shelter, food, medical care and vocational training for women living in difficult circumstances, so they can stand on their own feet again with dignity.',
    who: 'Women in distress / without support',
    link: WCD
  },
  {
    name: 'Ujjwala Yojana (WCD)',
    what: 'A scheme dedicated to preventing trafficking and to the rescue, rehabilitation and reintegration of women affected by it.',
    who: 'Women affected by trafficking',
    link: WCD
  },
  {
    name: 'Working Women Hostel',
    what: 'Safe and affordable housing for working women, with day-care for their children — for women working away from home.',
    who: 'Working women',
    link: WCD
  },
  {
    name: 'Mahila Shakti Kendra',
    what: 'A women\'s empowerment centre at village and block level — scheme information, skill training and community awareness in one place.',
    who: 'Rural women',
    link: WCD
  },
  {
    name: 'Stand-Up India',
    what: 'Bank loans for women entrepreneurs starting a new (greenfield) business — with a target of at least one woman entrepreneur from every bank branch.',
    who: 'Women who want to start a business (including SC/ST)',
    link: 'https://www.standupmitra.in'
  },
  {
    name: 'Mahila E-Haat',
    what: 'An online marketplace for women entrepreneurs and self-help groups — a platform to sell their products directly to customers.',
    who: 'Women entrepreneurs / SHG members',
    link: WCD
  }
];

const SCHEMES_HI = [
  {
    name: 'One Stop Centre (Sakhi)',
    what: 'एक ही जगह पर पुलिस सहायता, इलाज, कानूनी सलाह, काउंसलिंग और अस्थायी आश्रय — हिंसा से प्रभावित महिलाओं के लिए, हर ज़िले में।',
    who: 'कोई भी महिला जो हिंसा या संकट में हो',
    link: WCD
  },
  {
    name: 'Pradhan Mantri Matru Vandana Yojana (PMMVY)',
    what: 'पहले जीवित बच्चे के जन्म पर गर्भवती और स्तनपान कराने वाली माताओं को किश्तों में आर्थिक सहायता, ताकि आराम और पोषण मिल सके।',
    who: 'गर्भवती / स्तनपान कराने वाली महिलाएँ',
    link: 'https://pmmvy.wcd.gov.in'
  },
  {
    name: 'Beti Bachao Beti Padhao',
    what: 'बालिका के जन्म, शिक्षा और सुरक्षा को बढ़ावा देने वाला राष्ट्रीय अभियान — ज़िला स्तर पर टास्क फ़ोर्स और जागरूकता कार्यक्रम।',
    who: 'बालिकाएँ और उनके परिवार',
    link: WCD
  },
  {
    name: 'Sukanya Samriddhi Yojana',
    what: 'बालिका के नाम पर छोटी बचत योजना — बैंक या डाकघर में खाता खुलता है, ब्याज और कर लाभ के साथ भविष्य के लिए सुरक्षित बचत।',
    who: '10 वर्ष से कम आयु की बालिका के अभिभावक',
    link: INDIA_GOV
  },
  {
    name: 'Swadhar Greh',
    what: 'कठिन परिस्थितियों में जी रही महिलाओं के लिए आश्रय, भोजन, इलाज और व्यावसायिक प्रशिक्षण, ताकि वो सम्मान के साथ फिर खड़ी हो सकें।',
    who: 'संकटग्रस्त / बेसहारा महिलाएँ',
    link: WCD
  },
  {
    name: 'Ujjwala Yojana (WCD)',
    what: 'तस्करी (ट्रैफ़िकिंग) की रोकथाम और पीड़ित महिलाओं के बचाव, पुनर्वास और समाज में फिर से स्थापन के लिए समर्पित योजना।',
    who: 'तस्करी से प्रभावित महिलाएँ',
    link: WCD
  },
  {
    name: 'Working Women Hostel',
    what: 'कामकाजी महिलाओं के लिए सुरक्षित और किफ़ायती आवास, बच्चों के लिए डे-केयर सुविधा के साथ — घर से दूर काम करने वालों के लिए।',
    who: 'कामकाजी महिलाएँ',
    link: WCD
  },
  {
    name: 'Mahila Shakti Kendra',
    what: 'गाँव और ब्लॉक स्तर पर महिला सशक्तिकरण का केंद्र — योजनाओं की जानकारी, कौशल प्रशिक्षण और सामुदायिक जागरूकता एक ही जगह।',
    who: 'ग्रामीण महिलाएँ',
    link: WCD
  },
  {
    name: 'Stand-Up India',
    what: 'महिला उद्यमियों को अपना व्यवसाय (ग्रीनफ़ील्ड एंटरप्राइज़) शुरू करने के लिए बैंक लोन की सुविधा — हर बैंक शाखा से कम से कम एक महिला उद्यमी का लक्ष्य।',
    who: 'व्यवसाय शुरू करने की इच्छुक महिलाएँ (SC/ST सहित)',
    link: 'https://www.standupmitra.in'
  },
  {
    name: 'Mahila E-Haat',
    what: 'महिला उद्यमियों और स्वयं सहायता समूहों के लिए ऑनलाइन बाज़ार — अपने उत्पाद सीधे ग्राहकों को बेचने का मंच।',
    who: 'महिला उद्यमी / SHG सदस्य',
    link: WCD
  }
];

const RIGHTS_EN = [
  {
    title: 'The right to a Zero FIR',
    text: 'Wherever the crime happened, an FIR can be filed at any nearby police station. A station cannot refuse an FIR by citing jurisdiction — the case is later sent to the correct station.'
  },
  {
    title: 'Rules of arrest',
    text: 'As a rule, a woman cannot be arrested after sunset and before sunrise. At the time of arrest, the presence of a woman police officer and stating the reason are mandatory.'
  },
  {
    title: 'Domestic Violence Act, 2005',
    text: 'Protection orders, the right to keep living in the same house and financial relief against beating, abuse, economic exploitation or coercion at home — married or not, the rights are for everyone.'
  },
  {
    title: 'Safety at the workplace (POSH Act, 2013)',
    text: 'Every workplace must have a committee (ICC) for complaints of sexual harassment. The complaint stays confidential, and retaliation for complaining is itself a legal offence.'
  },
  {
    title: 'Free legal aid',
    text: 'Every woman has the right to a free lawyer and legal advice through the District Legal Services Authority (DLSA) and NALSA — not having money is no reason to be denied justice.'
  },
  {
    title: 'The right to free treatment',
    text: 'A survivor of an attack or sexual violence has the legal right to immediate free first treatment at government and private hospitals. A hospital cannot refuse treatment — treatment first, paperwork later.'
  }
];

const RIGHTS_HI = [
  {
    title: 'Zero FIR का अधिकार',
    text: 'अपराध किसी भी जगह हुआ हो, FIR किसी भी नज़दीकी थाने में दर्ज कराई जा सकती है। थाना क्षेत्र का बहाना करके FIR से मना नहीं कर सकता — बाद में केस सही थाने को भेजा जाता है।'
  },
  {
    title: 'गिरफ़्तारी के नियम',
    text: 'आम तौर पर महिला को सूर्यास्त के बाद और सूर्योदय से पहले गिरफ़्तार नहीं किया जा सकता। गिरफ़्तारी के समय महिला पुलिसकर्मी की उपस्थिति और कारण बताना अनिवार्य है।'
  },
  {
    title: 'घरेलू हिंसा अधिनियम, 2005',
    text: 'घर के अंदर मार-पीट, गाली-गलौज, आर्थिक शोषण या ज़बरदस्ती पर सुरक्षा आदेश, उसी घर में रहने का अधिकार और आर्थिक राहत — शादी-शुदा हो या न हो, अधिकार सबको है।'
  },
  {
    title: 'कार्यस्थल पर सुरक्षा (POSH Act, 2013)',
    text: 'हर कार्यस्थल पर यौन शोषण की शिकायत के लिए समिति (ICC) होना ज़रूरी है। शिकायत गुप्त रहती है और शिकायत करने पर बदले की कार्रवाई कानूनन अपराध है।'
  },
  {
    title: 'मुफ़्त कानूनी सहायता',
    text: 'हर महिला को ज़िला विधि सेवा प्राधिकरण (DLSA) और NALSA के माध्यम से मुफ़्त वकील और कानूनी सलाह का अधिकार है — पैसा न होना न्याय से वंचित रहने का कारण नहीं है।'
  },
  {
    title: 'मुफ़्त इलाज का अधिकार',
    text: 'हमले या यौन हिंसा की पीड़ित को सरकारी और निजी अस्पताल में तुरंत मुफ़्त प्राथमिक इलाज मिलना कानूनी अधिकार है। अस्पताल इलाज से मना नहीं कर सकता, पहले इलाज फिर काग़ज़ी कार्रवाई।'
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
  const { t, language } = useTranslation();
  const SCHEMES = language === 'hi' ? SCHEMES_HI : SCHEMES_EN;
  const RIGHTS = language === 'hi' ? RIGHTS_HI : RIGHTS_EN;
  return (
    <div className="max-w-6xl mx-auto px-4 py-10 pb-16 space-y-12">
      <div className="text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl" style={{ background: 'rgba(217,70,239,0.12)', border: '1px solid rgba(217,70,239,0.35)' }}>
          <HeartHandshake className="w-7 h-7 text-fuchsia-400" />
        </span>
        <h1 className="text-2xl md:text-3xl font-extrabold mt-4" style={{ color: 'var(--text-primary)' }}>
          {t('scTitle')}
        </h1>
        <p className="text-sm mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {t('scSubtitle')}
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
          <Landmark className="w-5 h-5 text-fuchsia-400" /> {t('scSchemesHead')}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SCHEMES.map((s) => (
            <article key={s.name} className="rounded-3xl p-5 flex flex-col gap-2.5" style={cardStyle}>
              <h3 className="font-bold text-[15px]" style={{ color: 'var(--text-primary)' }}>{s.name}</h3>
              <p className="text-sm leading-relaxed flex-1" style={{ color: 'var(--text-secondary)' }}>{s.what}</p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                <strong style={{ color: 'var(--text-secondary)' }}>{t('scWhoLabel')}</strong> {s.who}
              </p>
              <a
                href={s.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300 mt-1"
              >
                {t('scOfficialLink')} <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </article>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-extrabold flex items-center gap-2 mb-5" style={{ color: 'var(--text-primary)' }}>
          <Scale className="w-5 h-5 text-fuchsia-400" /> {t('scRightsHead')}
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
          {t('scDisclaimer')}
        </p>
      </section>
    </div>
  );
}
