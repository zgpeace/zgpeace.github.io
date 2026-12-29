const filters = document.querySelector('.filters');
const search = document.querySelector('#search-posts');
const year = document.querySelector('#year');
const sections = document.querySelectorAll('.catalog section');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');

function filterPosts() {
  const query = search.value.trim().toLowerCase();
  let matches = 0;
  for (const section of sections) {
    let visible = 0;
    for (const post of section.querySelectorAll('li')) {
      post.hidden = Boolean(year.value && section.id !== year.value) ||
        !post.textContent.toLowerCase().includes(query);
      if (!post.hidden) visible++;
    }
    section.hidden = visible === 0;
    matches += visible;
  }
  count.textContent = matches + ' 篇';
  empty.hidden = matches !== 0;
}

filters.hidden = false;
search.addEventListener('input', filterPosts);
year.addEventListener('change', filterPosts);
filterPosts();
