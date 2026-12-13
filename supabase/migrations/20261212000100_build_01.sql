-- Build #01, the first published CQ build (moved over from the previous site).
insert into public.builds (
  number, slug, title, category, summary, stack, highlights,
  thumb_url, poster_url, thumb_focus,
  reel_url, explore_url, code_url, demo_url, published, sort_order
) values (
  1,
  'animated-authentication-interface',
  'Animated Authentication Interface',
  'UI/UX',
  'A futuristic glass login and sign-up card with fluid state morphing and live password strength feedback.',
  array['HTML', 'CSS', 'JavaScript', 'Framer Motion'],
  array[
    'Input labels that move with SVG mask paths',
    'A live password strength meter based on entropy',
    'No web font downloads: it uses the system font stack',
    'Glass card that morphs between login and sign-up'
  ],
  '/assets/build-01-sm.webp',
  '/assets/build-01.webp',
  '72% 50%',
  'https://www.instagram.com/reel/Dd1XKn2SX7A/',
  'https://cornice-query.vercel.app/project/animated-authentication-interface',
  'https://cornice-query.vercel.app/downloads/CQ1-Animated-Authentication-Interface.zip',
  'https://cornice-query.vercel.app/projects/animated-authentication-interface/index.html',
  true,
  1
) on conflict (number) do nothing;
