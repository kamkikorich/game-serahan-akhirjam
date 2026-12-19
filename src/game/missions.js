// Fictional cases inspired by PERKESO's published inspection objectives.
// Answers award game bonuses, never a finding of legal liability.
export const cases = [
  {
    name: 'Pendaftaran pekerja',
    question: 'Nama pekerja baharu ada dalam senarai gaji tetapi tiada dalam daftar pekerja. Apa yang perlu disemak?',
    options: ['Status pendaftaran dan tarikh mula kerja', 'Jumlah bayaran caruman syarikat sahaja'],
    answer: 0,
    note: 'Semak maklumat setiap pekerja. Jumlah bayaran syarikat sahaja tidak menunjukkan siapa yang didaftarkan.',
  },
  {
    name: 'Rekod majikan',
    question: 'Alamat pada fail berbeza daripada alamat premis yang dilawati. Apakah tindakan yang sesuai?',
    options: ['Kekalkan alamat lama tanpa semakan', 'Sahkan perubahan dan kemas kini rekod'],
    answer: 1,
    note: 'Maklumat majikan yang tepat membantu pegawai menghubungi pihak yang betul untuk tindakan susulan.',
  },
  {
    name: 'Tunggakan caruman',
    question: 'Caruman bulan Mac tiada dalam rekod. Majikan menunjukkan resit bulan April. Apakah langkah seterusnya?',
    options: ['Tutup semakan kerana ada resit', 'Padankan tempoh caruman dengan bukti bayaran'],
    answer: 1,
    note: 'Bezakan tarikh bayaran daripada bulan caruman. Sahkan baki sebelum membuat susulan kutipan tunggakan.',
  },
  {
    name: 'Kekurangan caruman',
    question: 'Caruman telah dibayar, tetapi gaji yang dilaporkan berbeza daripada slip gaji. Apa yang perlu dibandingkan?',
    options: ['Butiran gaji, kadar terpakai dan bayaran', 'Tarikh bayaran sahaja'],
    answer: 0,
    note: 'Bayaran yang dibuat mungkin belum mencukupi. Semak komponen gaji dan kadar yang berkenaan sebelum menentukan beza.',
  },
  {
    name: 'Siasatan aduan',
    question: 'Pekerja mengadu potongan tertera pada slip gaji tetapi caruman tidak muncul. Bagaimana anda menyiasat?',
    options: ['Anggap potongan sebagai bukti bayaran', 'Semak aduan, slip gaji dan rekod caruman'],
    answer: 1,
    note: 'Slip gaji menunjukkan potongan. Padankan bukti daripada pihak berkaitan dengan rekod bayaran untuk menyiasat aduan.',
  },
  {
    name: 'Bimbingan majikan',
    question: 'Majikan mahu membetulkan rekod selepas pemeriksaan. Bagaimana anda membantu?',
    options: ['Jelaskan dapatan, pembetulan dan susulan', 'Serahkan jumlah keseluruhan tanpa penjelasan'],
    answer: 0,
    note: 'Penerangan yang jelas membantu majikan membetulkan rekod dan memahami tanggungjawab mereka terhadap pekerja.',
  },
];

export class MissionDesk {
  constructor(game) {
    this.game = game;
    this.panel = document.querySelector('#case-panel');
    this.buttons = [...this.panel.querySelectorAll('button')];
    this.buttons.forEach((button,i)=>button.addEventListener('click',()=>this.choose(i)));
    window.addEventListener('keydown',event=>{
      if(event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if(['Digit1','Numpad1'].includes(event.code)) this.choose(0);
      if(['Digit2','Numpad2'].includes(event.code)) this.choose(1);
    });
    const brief=document.querySelector('#brief');
    document.querySelector('#read-brief').onclick=()=>brief.showModal();
    this.reset();
  }

  reset(){
    this.done=new Set();
    this.index=-1;
    this.panel.hidden=true;
    clearTimeout(this.closeTimer);
  }

  open(index){
    clearTimeout(this.closeTimer);
    this.index=index;
    const item=cases[index];
    this.panel.hidden=false;
    this.panel.classList.remove('resolved');
    this.panel.querySelector('header').textContent='FAIL KNG / 0'+(index+1)+'   ·   '+this.done.size+'/6 DISEMAK';
    this.panel.querySelector('p').textContent=item.question;
    this.panel.querySelector('small').textContent='Tekan 1 atau 2 di sini. Barang di lantai cuma bonus.';
    this.buttons.forEach((button,i)=>{
      button.hidden=false;
      button.disabled=false;
      button.querySelector('span').textContent=item.options[i];
    });
  }

  choose(i){
    if(this.panel.hidden || this.game.state!=='playing' || this.done.has(this.index))return;
    const item=cases[this.index];
    const hint=this.panel.querySelector('small');
    if(i!==item.answer){
      hint.textContent='Bukti belum mencukupi. Cuba pilihan lain.';
      this.buttons[i].disabled=true;
      return;
    }
    this.done.add(this.index);
    this.game.player.orders++;
    this.game.player.heal(15);
    this.game.player.aoeCooldown=0;
    this.game.audio.checkpoint();
    this.panel.classList.add('resolved');
    this.panel.querySelector('header').textContent='DISEMAK   ·   '+this.done.size+'/6 FAIL';
    this.panel.querySelector('p').textContent=item.note;
    hint.textContent='+15 HP · R sedia · +1 Arahan Pengurus (G)';
    this.buttons.forEach(button=>button.hidden=true);
    this.closeTimer=setTimeout(()=>this.panel.hidden=true,8000);
  }

  report(){
    this.panel.hidden=true;
    document.querySelector('#case-score').textContent=this.done.size+'/6';
    const review=document.querySelector('#review');
    review.open=false;
    review.querySelector('ol').replaceChildren(...cases.map((item,i)=>{
      const li=document.createElement('li');
      li.textContent=(this.done.has(i)?'✓ ':'○ ')+item.name+' — '+item.note;
      return li;
    }));
  }
}
