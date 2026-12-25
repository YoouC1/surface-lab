-- Seed curated editorial surface & light starter recipes (idempotent).

insert into public.surface_presets (slug, title, author_name, note, theme, state_query, preview_meta, likes_count)
values
  (
    'editorial-paper-light',
    'Editorial Paper · Crisp Contact',
    'Surface Lab',
    'High overhead 112 deg key light with tight contact shadow and neutral paper elevation.',
    'light',
    'v=1&t=l&an=112&he=1.15&so=0.45&in=0.78&ct=1&am=1&el=2.4&is=0&lv=2&co=card&pr=apple&sp=0.055&ri=0.65&hr=0.45&sh=1&hu=220&ch=0.08&dv=1&bg=paper&tn=1&bl=16&sa=1.35&sc=0.58&sk=light&bk=photo&gx=48&gy=46&rf=18&rb=10&gr=0.14&ed=0.72&st=card&md=glass',
    '{"angle":112,"elevation":2,"blur":16,"hue":220,"preset":"apple"}'::jsonb,
    14
  ),
  (
    'obsidian-rim-dark',
    'Obsidian Rim · Dark Step 0.07',
    'Surface Lab',
    'Tactile dark-mode depth driven by 7% luminance steps and specular top hairline.',
    'dark',
    'v=1&t=d&an=95&he=1.3&so=0.6&in=0.85&ct=1&am=1&el=3.2&is=0&lv=3&co=popover&pr=linear&sp=0.07&ri=0.88&hr=0.72&sh=1&hu=258&ch=0.14&dv=1&bg=ink&tn=1&bl=22&sa=1.5&sc=0.66&sk=dark&bk=mesh&gx=52&gy=44&rf=24&rb=12&gr=0.18&ed=0.85&st=dialog&md=elevated',
    '{"angle":95,"elevation":3,"blur":22,"hue":258,"preset":"linear"}'::jsonb,
    11
  ),
  (
    'cobalt-liquid-glass',
    'Cobalt Liquid Glass · APCA Safe',
    'Surface Lab',
    'Saturated frosted glass with 26px blur, 0.72 scrim and chromatic cobalt shadow.',
    'light',
    'v=1&t=l&an=128&he=1.45&so=0.72&in=0.92&ct=1&am=1&el=3.8&is=0&lv=4&co=modal&pr=stripe&sp=0.05&ri=0.7&hr=0.55&sh=1&hu=236&ch=0.18&dv=1&bg=tint&tn=1&bl=26&sa=1.65&sc=0.72&sk=light&bk=photo&gx=50&gy=50&rf=30&rb=14&gr=0.12&ed=0.9&st=toast&md=glass',
    '{"angle":128,"elevation":4,"blur":26,"hue":236,"preset":"stripe"}'::jsonb,
    9
  )
on conflict (slug) do nothing;
