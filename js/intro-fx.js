// Shows each team's logo as a faded crest at its side of the intro.
for (const id of ['introTeam1Logo', 'introTeam2Logo']) {
  const img = document.getElementById(id);
  const sync = () => img.closest('.intro-team').style.setProperty(
    '--crest', img.getAttribute('src') ? `url("${img.src}")` : 'none');
  new MutationObserver(sync).observe(img, { attributes: true, attributeFilter: ['src'] });
  sync();
}
