/** 标题与字标。仅含静态路径，不拼用户数据。 */
const pixels: Record<string, string> = {
  B: '7f49494936',
  L: '7f40404040',
  O: '3e4141413e',
  C: '3e41414122',
  K: '7f08142241',
  W: '7f2010207f',
  R: '7f09192946',
  D: '7f4141221c',
};
let letters = '';
[...'BLOCK WORLD'].forEach((c, i) => {
  if (c !== ' ')
    pixels[c].match(/../g)!.forEach((b, x) => {
      for (let y = 0; y < 7; y++)
        if (parseInt(b, 16) & (1 << y))
          letters += '<rect x="' + (i * 7 + x) + '" y="' + y + '" width="1.12" height="1"/>';
    });
});
const latin = '<svg viewBox="0 0 75 7" fill="currentColor">' + letters + '</svg>';

export const brand = `<h1 aria-label="方块世界">
      <svg viewBox="-2 -1 98 31" role="img" aria-label="方块世界" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="cream" x2="0" y2="1"><stop stop-color="#fffef1"/><stop offset=".48" stop-color="#fff9d7"/><stop offset=".49" stop-color="#ffedac"/><stop offset="1" stop-color="#ffde86"/></linearGradient>
          <g id="type" fill-rule="evenodd">
            <path d="M0 4H8V3H7V0H11V1H12V4H19V7H9V9H17V17H16V19H10V16H13V12H9V14H8V16H6V18H4V19H0V16H2V15H4V13H5V7H0Z"/>
            <path transform="translate(21 0)" d="M0 5H2V1H5V5H7V8H5V13H7V16H5V17H2V18H0V14H2V8H0ZM8 3H11V0H14V3H18V9H20V12H16V14H17V15H18V16H20V19H17V18H15V16H13V14H12V16H11V17H10V18H8V19H5V17H7V15H9V13H10V12H7V9H11V6H8ZM14 6V9H15.5V6Z"/>
            <path transform="translate(44 0)" d="M0 5H2V1H5.5V5H8V0H11V5H14V0H17V5H20V8H17V14H8V8H5.5V16H19V19H2V8H0ZM11 8V11H14V8Z"/>
            <path transform="translate(67 0)" d="M1 0H18V10H14V11H16V12H19V15H16V19H12.5V14H11V12H10V11H9V12H8V16H7V18H5V19H1V16H4V14H3V15H0V12H3V11H5V10H1ZM4.5 2.5V4H8V2.5ZM11 2.5V4H14.5V2.5ZM4.5 6V7.5H8V6ZM11 6V7.5H14.5V6Z"/>
          </g>
        </defs>
        <g transform="translate(4,5)" stroke-linejoin="miter">
          <use href="#type" y="3.15" fill="#244263" stroke="#25446b" stroke-width="2.6" opacity=".45"/>
          <use href="#type" y="2" fill="#30304a" stroke="#2a273c" stroke-width="2.4"/>
          <use href="#type" y="1.8" fill="#aa562e" stroke="#aa562e" stroke-width=".35"/>
          <use href="#type" y="1.1" fill="#f0983a" stroke="#f0983a" stroke-width=".7"/>
          <use href="#type" fill="url(#cream)" stroke="#30253b" stroke-width="1.4" paint-order="stroke"/>
          <path d="M.5 4.5H6V5H.5ZM22 5.5H25V6H22ZM44.5 5.5H48V6H44.5ZM68.5 .5H75V1H68.5Z" fill="white"/>
        </g>
      </svg>
      <i data-i="sprout"></i><i class="star s1" data-i="spark"></i><i class="star s2" data-i="spark"></i><i class="star s3" data-i="spark"></i>
      <span class="sub" aria-hidden="true"><i></i><span id="latin">${latin}</span><i></i></span>
    </h1>`;
