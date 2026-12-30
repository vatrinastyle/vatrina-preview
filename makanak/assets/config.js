/* مَكانك — إعدادات الاتصال.
   عشان تشغّل على السيرفر المحلي: سيبه فاضي {} وشغّل python3 server/app.py
   عشان تشغّل على Supabase: املا القيمتين دول. */
window.MAKANAK_CONFIG = {
  supabaseUrl: "https://ijmdhvuldolukzdmxafs.supabase.co",
  supabaseKey: "sb_publishable_U-Ko6r6OGZH-zYtR9PQurg_nGIXmh-2",
  // مفتاح واحد بيشغّل/يقفل الباقات والاشتراكات في كل الموقع.
  // false = مفيش أي ذكر للأسعار أو الباقات في العرض العام (الوضع الحالي).
  flags: { packages: false }
};
