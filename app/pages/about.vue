<script setup lang="ts">
definePageMeta({ bottomNav: true });

const title = "เกี่ยวกับ Thai Open Quran Project";
const description =
  "quran.in.th คือที่อ่านอัลกุรอานพร้อมความหมายภาษาไทยแบบเปิด ทำโดยอาสาสมัคร เปิดซอร์สโค้ด และกำลังมองหาคนมาช่วยตรวจทานคำแปล พากย์เสียงบทเรียนกิรออะตี และร่วมพัฒนาโค้ด";

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: "website",
  ogUrl: "https://read.quran.in.th/about",
});
useHead({ link: [{ rel: "canonical", href: "https://read.quran.in.th/about" }] });

const intro = [
  "โครงการเพื่อการพัฒนาฐานข้อมูลอัลกุรอานภาษาไทย (quran.in.th) เป็นที่ให้คุณเปิดอ่านอัลกุรอานพร้อมความหมายภาษาไทยได้ฟรี ไม่ต้องสมัครสมาชิก จะอ่านบนโทรศัพท์หรือคอมพิวเตอร์ก็ได้",
  "ความหมายภาษาไทยที่คุณอ่านมาจากคำแปลของศูนย์กษัตริย์ฟาฮัดเพื่อการพิมพ์กุรอาน และตัฟซีร อัล-มุคตะศ็อร ซึ่งอธิบายความหมายโดยสรุป คุณเลือกฉบับที่อยากอ่านได้เอง",
  "โครงการนี้ทำโดยอาสาสมัคร และเปิดซอร์สโค้ดให้ทุกคนดูได้ คำแปลออนไลน์บางส่วนยังอยู่ระหว่างตรวจทานเทียบกับฉบับพิมพ์ ซึ่งเป็นงานที่คุณช่วยได้",
];

const FACEBOOK = "https://www.facebook.com/quran.in.th";

const roles = [
  {
    key: "proofread",
    title: "อาสาตรวจทานคำแปล",
    who: "สำหรับคุณที่อ่านภาษาไทยได้ละเอียด และชอบงานที่ต้องใช้ความรอบคอบ",
    what: "ตรวจทานคำแปลเวอร์ชันออนไลน์เทียบกับฉบับพิมพ์ทีละอายะห์ แล้วเสนอแก้ไขจุดที่ไม่ตรงกัน ทีมงานจะตรวจอีกครั้งก่อนเผยแพร่",
    need: "ความใส่ใจในรายละเอียด และเวลาว่างเท่าที่คุณสะดวก ทักเพจเพื่อรับลิงก์เชิญเข้าระบบตรวจทาน",
    cta: "ทักเพจเพื่อรับลิงก์เชิญ",
    href: "https://www.facebook.com/quran.in.th",
  },
  {
    key: "voice",
    title: "อาสาพากย์เสียงกิรออะตี",
    who: "สำหรับคุณที่อ่านอัลกุรอานได้ถูกต้อง และพูดภาษาไทยได้ชัด",
    what: "อัดเสียงบรรยายภาษาไทยให้บทเรียนกิรออะตีที่ quran.in.th/learn ให้ผู้เริ่มเรียนฟังแล้วเข้าใจ และออกเสียงตัวอย่างให้ถูกฐานเสียงในจุดที่ต้องอ่านให้ฟัง",
    need: "ห้องที่เงียบ โทรศัพท์หรือไมโครโฟน และพื้นฐานการอ่านอัลกุรอานที่ดี",
    cta: "ทักเพจ quran.in.th",
    href: FACEBOOK,
  },
  {
    key: "code",
    title: "นักพัฒนา",
    who: "สำหรับคุณที่เขียนโค้ด และอยากช่วยในแบบที่ถนัด",
    what: "โค้ดของหน้าอ่านนี้ API และเว็บ quran.in.th เปิดอยู่บน GitHub คุณเปิด issue เสนอแนวทาง หรือส่ง pull request ได้เลย",
    need: "พื้นฐาน TypeScript กับ Vue หรือ Nuxt ส่วนฝั่งเซิร์ฟเวอร์ทำงานบน Cloudflare Workers",
    cta: "ดูโค้ดบน GitHub",
    href: "https://github.com/quran-th",
  },
] as const;

const router = useRouter();
function goBack() {
  if (window.history.state?.back) router.back();
  else navigateTo("/");
}
</script>

<template>
  <div class="mx-auto w-full max-w-[1120px] bg-canvas px-5 pt-2 pb-10 font-sans text-fg md:px-8 md:pt-12 lg:pb-16">
    <div class="-mx-2 mb-1 flex h-12 items-center md:hidden">
      <UiIconButton aria-label="กลับ" class="text-fg" @click="goBack">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
      </UiIconButton>
    </div>
    <!-- Wide screens: the intro reads at a comfortable measure and the contact card fills the column beside it -->
    <div class="lg:grid lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)] lg:items-start lg:gap-14">
    <section aria-labelledby="about-title">
      <p class="m-0 text-sm font-semibold text-accent">Thai Open Quran Project</p>
      <h1 id="about-title" class="m-0 mt-1.5 text-[24px] font-bold leading-[1.3] tracking-[-0.01em] md:mt-2 md:text-4xl">เกี่ยวกับโครงการ</h1>
      <div class="mt-4 flex flex-col gap-3 font-reading text-base leading-[1.75] text-fg-2 md:mt-5 md:gap-4 md:text-[17px] md:leading-[1.8]">
        <p v-for="text in intro" :key="text" class="m-0"><ThaiText :text="text" /></p>
      </div>
    </section>

    <aside aria-label="ติดต่อเรา" class="mt-8 hidden flex-col gap-4 rounded-2xl bg-surface p-6 lg:mt-10 lg:flex">
      <h2 class="m-0 text-lg font-bold">ติดต่อเรา</h2>
      <p class="m-0 font-reading text-base leading-[1.75] text-fg-2">
        <ThaiText text="มีคำถาม ข้อเสนอแนะ หรืออยากช่วยในแบบอื่น ทักมาที่เพจได้เลย" />
      </p>
      <a :href="FACEBOOK" target="_blank" rel="noopener" class="inline-flex h-11 w-fit items-center gap-2 rounded-full bg-fg px-5 text-sm font-semibold text-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        ทักเพจ quran.in.th
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
      </a>
      <p class="m-0 rounded-xl bg-canvas p-4 font-reading text-[15px] leading-[1.7] text-fg-2">
        <ThaiText text="หากพบข้อผิดพลาดในเนื้อหา กดปุ่มรูปธงที่อายะห์นั้นเพื่อรายงาน หรือติดต่อเพจ quran.in.th" />
      </p>
    </aside>
    </div>

    <section aria-labelledby="join-title" class="mt-10 md:mt-16">
      <h2 id="join-title" class="m-0 text-[21px] font-bold md:text-[28px]">ร่วมขับเคลื่อนไปด้วยกัน</h2>
      <p class="m-0 mt-2 max-w-[640px] font-reading text-base leading-[1.75] text-fg-2 md:text-[17px] md:leading-[1.8]">
        <ThaiText text="ถ้าคุณอยากช่วยให้คนไทยอ่านและเข้าใจอัลกุรอานได้ดีขึ้น ตอนนี้มีงานที่รอคุณอยู่ เลือกงานที่ถนัด แล้วเริ่มได้เลย" />
      </p>

      <ul class="m-0 mt-5 grid list-none gap-3 p-0 md:mt-6 md:gap-4 lg:grid-cols-3">
        <li v-for="r in roles" :key="r.key" class="flex flex-col gap-3 rounded-2xl bg-surface p-4 md:gap-4 md:p-6">
          <div class="flex items-center gap-3 md:flex-col md:items-start md:gap-4">
          <span aria-hidden="true" class="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-tint text-accent md:size-11">
            <svg v-if="r.key === 'proofread'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5z" /><path d="M20 12V5.5A1.5 1.5 0 0 0 18.5 4H13v7" /><path d="m14 17 2 2 4-4" /></svg>
            <svg v-else-if="r.key === 'voice'" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></svg>
            <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" /></svg>
          </span>
          <h3 class="m-0 text-[17px] font-bold md:text-[19px]">{{ r.title }}</h3>
          </div>
          <p class="m-0 font-reading text-[15px] leading-[1.7] text-fg-2 md:text-base md:leading-[1.75]"><ThaiText :text="r.who" /></p>
          <dl class="m-0 flex flex-col gap-3">
            <div>
              <dt class="text-[13px] font-semibold text-fg-muted">สิ่งที่คุณจะทำ</dt>
              <dd class="m-0 mt-0.5 font-reading text-[15px] leading-[1.7] text-fg-2"><ThaiText :text="r.what" /></dd>
            </div>
            <div>
              <dt class="text-[13px] font-semibold text-fg-muted">สิ่งที่ต้องมี</dt>
              <dd class="m-0 mt-0.5 font-reading text-[15px] leading-[1.7] text-fg-2"><ThaiText :text="r.need" /></dd>
            </div>
          </dl>
          <a
            :href="r.href"
            target="_blank"
            rel="noopener"
            class="mt-auto inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-fg px-5 text-[15px] font-semibold text-canvas md:h-11 md:w-fit md:text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {{ r.cta }}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
          </a>
        </li>
      </ul>
    </section>

    <section aria-labelledby="contact-title" class="mt-10 max-w-[640px] md:mt-16 lg:hidden">
      <h2 id="contact-title" class="m-0 text-[21px] font-bold md:text-[28px]">ติดต่อเรา</h2>
      <div class="mt-3 flex flex-col gap-3 font-reading text-base leading-[1.75] text-fg-2 md:gap-4 md:text-[17px] md:leading-[1.8]">
        <p class="m-0">
          <ThaiText text="มีคำถาม ข้อเสนอแนะ หรืออยากช่วยในแบบอื่น ทักมาที่เพจ" />{{ " " }}
          <a :href="FACEBOOK" target="_blank" rel="noopener" class="font-sans font-semibold text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-accent">quran.in.th บน Facebook</a>{{ " " }}
          <span class="whitespace-nowrap">ได้เลย</span>
        </p>
        <p class="m-0 rounded-2xl bg-surface p-4 text-[15px] leading-[1.7] md:p-5 md:text-base">
          <ThaiText text="หากพบข้อผิดพลาดในเนื้อหา กดปุ่มรูปธงที่อายะห์นั้นเพื่อรายงาน หรือติดต่อเพจ quran.in.th" />
        </p>
      </div>
    </section>
  </div>
</template>
