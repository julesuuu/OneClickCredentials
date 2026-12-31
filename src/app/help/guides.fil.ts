import { capture, type Guide } from './guide-data';

const missingEmail =
  'Wala ang email? Tingnan ang Spam o Junk. Sa iCloud Mail, buksan ang Junk, piliin ang hinihintay mong email mula sa OneClick at ilipat ito sa Inbox. Makakatulong ito para sa Inbox mapunta ang mga susunod na email.';

const trackRequests = capture(
  'transactions',
  'Nasa profile card sa dashboard ang “Track requests”.',
);
const profile = capture('profile', 'Nasa ilalim ng “Complete your profile” ang “Complete Profile”.');
const forgot = capture('forgot', 'Katabi ng “Password” ang link na “Forgot your password?”');

export const guides: readonly Guide[] = [
  {
    id: 'sign-in',
    title: 'Gumawa ng account o mag-sign in',
    steps: [
      {
        instruction: 'Kung wala ka pang account, pindutin ang “Sign Up” sa itaas ng sign-in card.',
        note: 'May account ka na? Dumiretso sa hakbang 4.',
        visual: capture(
          'signup',
          'Nasa itaas ng sign-in card ang “Sign Up” tab, katabi ng “Sign In”.',
        ),
      },
      {
        instruction:
          'Ilagay ang pangalan at email address mo. Gumawa ng password at pindutin ang “Create an account”.',
        visual: capture('create', 'Nasa ibaba ng tatlong kahon ang “Create an account”.'),
      },
      {
        instruction:
          'Tingnan ang inbox mo. Ilagay sa website ang anim na numero mula sa email at pindutin ang “Verify code”.',
        note: 'Para makita ang halimbawang email, buksan ang “Hanapin ang code sa email (OTP)” sa ibaba.',
        visual: capture('verify', 'May anim na kahon sa itaas ng “Verify code”.'),
      },
      {
        instruction:
          'Kung kailangan mo pang mag-sign in, ilagay ang email address at password mo. Pindutin ang “Login”.',
        visual: capture('login', 'Nasa ibaba ng kahon para sa password ang “Login”.'),
      },
      {
        instruction: 'Kung may “Complete Profile” sa dashboard mo, pindutin ito.',
        note: 'Ilagay ang mga hinihinging detalye at pindutin ang “Continue” sa bawat pahina. Sa huling pahina, pindutin ang “Save profile”.',
        visual: profile,
      },
      {
        instruction:
          'Kung nakalimutan mo ang password mo, pindutin ang “Forgot your password?” sa pahina ng pag-sign in.',
        visual: forgot,
      },
    ],
  },
  {
    id: 'otp',
    title: 'Hanapin ang code sa email (OTP)',
    steps: [
      {
        instruction:
          'Iwang bukas ang website. Buksan ang email app mo at hanapin ang pinakabagong email mula sa OneClick Credentials.',
        note: missingEmail,
        visual: {
          kind: 'example',
          key: 'inbox',
          format: 'inbox',
          label: 'Halimbawa',
          heading: 'OneClick Credentials',
          body: 'Inbox',
          highlight: 'Verify Your Email Address',
        },
      },
      {
        instruction:
          'Hanapin sa email mo ang code na binubuo ng anim na numero. Halimbawa lang ang code sa ibaba.',
        note: 'Huwag ibigay kahit kanino ang code mo. Kung magpapalit ka ng nakalimutang password, gamitin ang link sa email na “Reset your password”.',
        visual: {
          kind: 'example',
          key: 'verification',
          format: 'code',
          label: 'Halimbawa',
          heading: 'Verify Your Email Address',
          body: 'Verification code',
          highlight: '482916',
        },
      },
      {
        instruction:
          'Bumalik sa website. Ilagay ang code sa “Email Code” at pindutin ang “Verify code”.',
        visual: capture('verify', 'Maglagay ng tig-isang numero sa bawat kahon ng “Email Code”.'),
        note: 'Kung nag-expire na ang code, humingi ng bago. Para sa bagong account, pindutin ang “Resend Verification Email” kapag puwede na. Gamitin ang pinakabagong code.',
      },
    ],
  },
  {
    id: 'install',
    title: 'I-install ang OneClick sa Android o iPhone',
    steps: [
      {
        instruction: 'Buksan ang oneclickapp.online sa telepono mo. Sundin ang mga hakbang para sa gamit mong telepono.',
        visual: {
          kind: 'example',
          key: 'install-app',
          format: 'install',
          label: 'Halimbawa',
          heading: 'Dashboard ng estudyante',
          body: 'Menu → Account',
          highlight: 'Install app',
        },
      },
      {
        instruction: 'Android: Sa Chrome, mag-sign in at buksan ang menu ng dashboard. Sa ilalim ng “Account”, pindutin ang “Install app” at kumpirmahin.',
        note: 'Kung wala ito, buksan ang ⋮ menu ng Chrome at piliin ang “Add to Home screen” → “Install”.',
      },
      {
        instruction: 'iPhone: Sa Safari, pindutin ang Share → “Add to Home Screen”. Kung may “Open as Web App”, i-on ito. Pindutin ang “Add”.',
      },
      {
        instruction: 'Pindutin ang icon ng OneClick sa Home Screen. Mag-sign in kung hihingin.',
        note: 'Kailangan ng internet para makita o maipadala ang mga request. Kung offline ka, kumonekta ulit at pindutin ang “Try again”.',
      },
    ],
  },
  {
    id: 'request',
    title: 'Humiling ng dokumento',
    steps: [
      {
        instruction: 'Sa dashboard mo, pindutin ang “Request documents”.',
        visual: capture('new', 'Nasa profile card sa dashboard ang “Request documents”.'),
        note: 'Kung “Complete Profile” ang nakikita mo, pindutin ito at i-save muna ang mga detalye mo.',
      },
      {
        instruction:
          'Pindutin ang bawat dokumentong kailangan mo. May lalabas na tsek sa tabi ng bawat napili mo.',
        visual: capture('document', 'May tsek sa tabi ng Transcript of Records.'),
        note: 'Puwede kang pumili ng hanggang 10 dokumento sa isang kahilingan. Tig-isang kopya ang makukuha mo sa bawat napili. Kung naihiling mo na ang isang dokumento, tingnan ang “Track requests”.',
      },
      {
        instruction:
          'Suriin ang mga dokumento at kabuuang bayarin sa “Order Summary”. Pindutin ang “Continue to payment”.',
        visual: capture('submit', 'Nasa ilalim ng kabuuang bayarin ang “Continue to payment”.'),
      },
      {
        instruction:
          'Piliin ang paraan ng pagbabayad at kumpirmahin ang kahilingan mo. Itala ang reference number sa “Request details”.',
        visual: capture(
          'details',
          'Makikita sa “Request details” ang reference number, kabuuang bayarin, at petsa ng pagsusumite.',
        ),
        note: 'Kung hindi ka sigurado kung natanggap na ang kahilingan mo, tingnan muna ang “Track requests” bago muling magpadala.',
      },
    ],
  },
  {
    id: 'payment',
    title: 'Magbayad para sa dokumento',
    steps: [
      {
        instruction: 'Tingnan ang halagang babayaran at piliin kung paano ka magbabayad.',
        visual: capture('method', 'GCash ang napiling paraan ng pagbabayad.'),
        note: 'Pumili sa mga nakalistang opsyon: GCash, Maya, QR Ph, o “Cash at pickup”. Kung mamaya ka pa magbabayad, buksan ang “Track requests” at pindutin ang “Pay now” kung mayroon.',
      },
      {
        instruction:
          'Para sa bagong kahilingan, pindutin ang “Proceed to online checkout” at sundin ang mga tagubilin sa pagbabayad online.',
        visual: capture(
          'checkout',
          'Nasa itaas ng “Edit documents” ang “Proceed to online checkout”.',
        ),
        note: 'Kung cash ang gagamitin mo, pindutin ang “Confirm cash at pickup”. Magbayad sa cashier kapag kukunin mo na ang mga dokumento. Mananatiling “Pending” ang bayad hanggang makumpirma ito ng kawani.',
      },
      {
        instruction:
          'Pagkatapos magbayad online, bumalik sa website. Hanapin ang “Payment confirmed” sa pahina ng pagbabayad o “Paid” sa “Track requests”.',
        visual: capture('paid', 'Nasa itaas ng “Continue to appointment” ang “Payment confirmed”.'),
        note:
          'Kung “Pending” pa rin, pindutin ang “Check payment status” pagbalik sa website o ' +
          '“Refresh status” sa kahilingan mo. Kung nabawasan na ang pera sa account mo o ' +
          'hindi ka sigurado, magtanong muna sa registrar bago muling magbayad.',
      },
    ],
  },
  {
    id: 'tracking',
    title: 'Tingnan ang status ng kahilingan ko',
    steps: [
      {
        instruction:
          'Sa dashboard mo, pindutin ang “Track requests”.',
        visual: trackRequests,
        note: 'Kung computer ang gamit mo, puwede mo ring piliin ang “Transactions” sa menu sa gilid.',
      },
      {
        instruction:
          'Hanapin ang kahilingan mo gamit ang reference number o pangalan ng dokumento.',
        visual: capture(
          'status',
          'Nasa ilalim ng reference number ang “Ready”. Nasa ilalim ng “Payment” ang “Paid”.',
        ),
        note: 'Magkaiba ang status ng kahilingan at ng bayad. Kahit “Paid” na, hindi ibig sabihin na puwede nang kunin ang dokumento.',
      },
      {
        instruction: 'Tingnan ang status sa card ng kahilingan mo.',
        note: '“Submitted” ang makikita kapag natanggap na ang kahilingan mo. Ang “Processing” ay nangangahulugang inaasikaso na ito ng registrar. Kapag “Ready” na, tingnan ang iskedyul ng pagkuha. Kapag “Completed” na, tapos na ang proseso.',
      },
      {
        instruction: 'Para kanselahin ang kahilingang hindi pa bayad, buksan ang “Transactions” at pindutin ang “Cancel request” habang “Submitted” pa ang status.',
        note: 'Kanselahin muna ang nakatakdang appointment. Kung nagbabayad online, hintayin muna ang resulta. Kung bayad na, sinimulan na ang pagproseso, o walang “Cancel request”, makipag-ugnayan sa registrar.',
      },
      {
        instruction: 'Kung “Rejected” ang status, basahin muna ang dahilan bago muling humiling.',
        note: 'Kapag “Cancelled”, hindi na aktibo ang kahilingan. Kapag “Refunded”, naibalik na ang bayad. Magtanong sa registrar kung hindi malinaw ang dahilan o ang susunod na gagawin.',
      },
    ],
  },
  {
    id: 'notifications',
    title: 'Tingnan ang mga abiso at email',
    steps: [
      {
        instruction: 'Pindutin ang kampanilya sa kanang itaas ng dashboard.',
        visual: capture('bell', 'Katabi ng icon ng account ang kampanilya.'),
      },
      {
        instruction: 'Basahin ang pinakabagong abiso tungkol sa dokumento mo.',
        visual: {
          kind: 'example',
          key: 'ready-alert',
          format: 'notification',
          label: 'Halimbawa',
          heading: 'Ready for Pickup',
          body: 'Puwede mo nang kunin ang Transcript of Records mo.',
          highlight: 'Ready for Pickup',
        },
        note: 'Kung inaasikaso pa ng registrar ang kahilingan mo, hintayin ang susunod na abiso. Kung puwede nang kunin ang dokumento, tingnan ang iskedyul mo.',
      },
      {
        instruction:
          'Hanapin ang email tungkol sa dokumentong iyon. Kung may nakasaad na petsa at oras ng pagkuha, itala ang mga ito.',
        visual: {
          kind: 'example',
          key: 'ready-email',
          format: 'email',
          label: 'Halimbawa',
          heading: 'Your Transcript of Records is ready for pickup',
          body: 'Magtakda ng iskedyul para makuha ang mga dokumento mo.',
          highlight: 'Book pickup appointment',
        },
        note: 'Kung pinapipili ka ng iskedyul sa email, tingnan muna sa “Track requests” kung may nakatakda ka nang appointment.',
      },
      { instruction: missingEmail },
    ],
  },
  {
    id: 'pickup',
    title: 'Magtakda ng iskedyul at kunin ang mga dokumento',
    steps: [
      {
        instruction:
          'Buksan ang “Track requests” at tingnan ang “Pickup”. Kung “Scheduled” ang nakalagay, dumiretso sa hakbang 5.',
        visual: capture('scheduled', 'Kasunod ng petsa at oras ng pagkuha ang “Scheduled”.'),
        note: 'Kung kinansela ng registrar ang appointment mo, tingnan ang dahilan sa mga abiso. Pumili ng bagong petsa para sa parehong kahilingan. Hindi mo kailangang magbayad ulit.',
      },
      {
        instruction:
          'Para magtakda ng appointment, pindutin ang “Schedule pickup” kapag puwede na.',
        visual: capture('schedule', 'Nasa ibaba ng “Ready to schedule” ang “Schedule pickup”.'),
        note: 'Puwede ka ring magtakda ng iskedyul pagkatapos mong piliin ang “Cash at pickup” o kapag nakumpirma na ang bayad mo online.',
      },
      {
        instruction: 'Pumili ng petsa sa kalendaryo.',
        visual: capture('calendar', 'Nakamarka sa kalendaryo ang napiling petsa ng pagkuha.'),
        note: 'Puwede kang pumili ng petsa hanggang 30 araw mula ngayon. Para sa araw na ito, magsasara ang AM sa tanghali at ang PM sa alas-5 ng hapon (oras sa Maynila). Kung wala pang mapili, tingnan ulit sa ibang oras.',
      },
      {
        instruction:
          'Piliin ang AM (umaga) o PM (hapon). Suriin ang petsa at oras, saka pindutin ang “Confirm appointment”.',
        visual: capture(
          'confirm',
          'Nasa itaas ng “Confirm appointment” ang napiling petsa at oras.',
        ),
      },
      {
        instruction:
          'Tingnan ang mga detalye ng appointment mo. Kapag “Ready” na ang status, pumunta sa tanggapan ng registrar sa itinakdang petsa at oras.',
        visual: capture(
          'booked',
          'Makikita sa “Appointment booked” ang reference number, petsa, at oras.',
        ),
        note: 'Kung cash ang pinili mo, magbayad sa cashier kapag kukunin mo na ang mga dokumento. Kung araw na ng appointment mo at hindi pa handa ang mga dokumento, makipag-ugnayan sa registrar.',
      },
      {
        instruction: 'Kapag “Ready” na ang kahilingan mo at may iskedyul ka na, ipakita sa registrar ang QR code mula sa pinakabagong email tungkol sa pagkuha at ang valid ID mo. Maaari mo ring pindutin ang “View claim stub” sa “Transactions”.',
        note: 'Kung hindi ma-scan ang QR code, ibigay sa registrar ang reference number ng kahilingan mo. Kailangan pa rin ang valid ID. Sikaping kunin ang mga dokumento sa loob ng 30 araw mula sa abisong “Ready”. Hindi awtomatikong mawawalan ng bisa ang kahilingan mo.',
      },
    ],
  },
  {
    id: 'troubleshooting',
    title: 'Mga solusyon sa karaniwang problema',
    steps: [
      {
        instruction: missingEmail,
        note: 'Kung wala sa dalawang folder, tiyaking tama ang email address na inilagay mo.',
      },
      {
        instruction: 'Naghihintay ka ba ng verification code?',
        note: 'Para sa bagong account, pindutin ang “Resend Verification Email” kapag puwede na. Gamitin lang ang pinakabagong code.',
      },
      {
        instruction:
          'Nakalimutan mo ang password mo? Pindutin ang “Forgot your password?” sa pahina ng pag-sign in at ilagay ang email address mo. Buksan ang link sa email na “Reset your password”.',
        visual: forgot,
      },
      {
        instruction:
          'Hindi makapagsimula ng kahilingan? Pindutin ang “Complete Profile” sa dashboard at i-save ang mga detalye mo.',
        visual: profile,
      },
      {
        instruction:
          'Hindi mo makita ang kahilingan o bayad mo? Pindutin ang “Track requests” sa dashboard at tingnan ang reference number at status ng bayad.',
        visual: trackRequests,
        note: 'Kung may hindi pa rin malinaw, ibigay ang reference number sa registrar at ipaliwanag ang nangyari. Huwag ibigay ang password o verification code mo.',
      },
    ],
  },
];
