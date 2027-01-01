import {fileSelection} from './phase14-model.js?v=1.2.0';
const element=(tag,cls='',text='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=text;return x};
// Keep the original named controls in the same form so the existing validation,
// drafts, BYOK transcribe and upload pipeline remain intact.
export function composePost(form,{power=false,cloud=false,map=false,toast,icon}) {
 if(!form||form.dataset.p14Composer)return;form.dataset.p14Composer='true';form.classList.add('ideas-compose');
 const editor=form.querySelector('#rich-editor'),submit=form.querySelector('button[type=submit]'),file=form.elements.file;
 if(!editor||!submit)return;const title=form.elements.title;if(title){title.placeholder='Title (optional)';title.closest('label')?.classList.add('ideas-composer-title')}editor.setAttribute('aria-label','Your ideas');
 const groups={media:['url','file','camera','voice'],poll:['poll','poll_mode'],style:['color','card-size','card-border','tags','equation','language','code','publish']};
 if(!map)groups.style.push('location');
 const details={};const after=element('div','p14-composer-extra'),actions=element('div','p14-composer-actions');actions.setAttribute('role','group');actions.setAttribute('aria-label','Post additions');
 const make=(key,title,glyph,fields)=>{const d=element('details','p14-composer-section');d.dataset.addition=key;const summary=element('summary','',title);d.append(summary);const content=element('div','p14-composer-content');for(const name of fields){const control=form.elements[name],label=control?.closest('label');if(label)content.append(label)}if(key==='media'){const record=form.querySelector('[data-act=record]')?.closest('.formatbar');if(record)content.append(record)}if(key==='style'){const drawing=form.querySelector('#post-drawing-data');const wrapper=drawing?.closest('details');if(wrapper&&wrapper!==d)content.append(wrapper)}if(!content.children.length)return;d.append(content);d.open=power||key==='poll'&&!!form.elements.poll?.value||key==='media'&&!!form.elements.url?.value||key==='style'&&!!form.elements.publish?.value;after.append(d);details[key]=d;return d};
 make('media','Attachments and links','paperclip',groups.media);make('poll','Poll options','chart',groups.poll);make('style','More post options','settings',groups.style);
 const add=(label,key,glyph,focus)=>{if(!details[key])return;const btn=element('button','p14-attachment-action');btn.type='button';btn.innerHTML=icon(glyph)+'<span>'+label+'</span>';btn.onclick=()=>{details[key].open=true;const target=focus&&form.elements[focus];if(target?.type==='file')target.click();else if(target)target.focus();else details[key].querySelector('summary').focus()};actions.append(btn)};
 if(cloud){add('File / media','media','paperclip','file');add('Camera','media','image','camera');add('Audio','media','mic','voice')}add('Link','media','link','url');add('Poll','poll','chart','poll');if(form.querySelector('#post-drawing-data'))add('Drawing','style','edit');add('More','style','settings');editor.closest('.rich-field').after(actions);
 submit.before(after);
 const footer=element('div','ideate-compose-footer'),feedback=element('p','ideate-compose-feedback');
 feedback.dataset.composeFeedback='';feedback.setAttribute('role','status');footer.append(feedback);
 submit.before(footer);footer.append(submit);
 const dialog=form.closest('dialog'),viewport=globalThis.visualViewport;
 if(dialog&&viewport){
  const layout=()=>{
   dialog.style.setProperty('--ideate-editor-top',viewport.offsetTop+'px');
   dialog.style.setProperty('--ideate-editor-height',viewport.height+'px');
  };
  const cleanup=()=>{viewport.removeEventListener('resize',layout);viewport.removeEventListener('scroll',layout);observer.disconnect()};
  const observer=new MutationObserver(()=>{if(!form.isConnected)cleanup()});
  observer.observe(dialog,{childList:true,subtree:true});
  viewport.addEventListener('resize',layout);viewport.addEventListener('scroll',layout);
  dialog.addEventListener('close',cleanup,{once:true});
  layout();
 }
 const state=element('span','p14-draft-state','Draft auto-save enabled');state.setAttribute('role','status');if(form.querySelector('.muted')?.textContent.includes('Draft auto-saves')||[...form.querySelectorAll('small')].some(x=>x.textContent.includes('Draft auto-saves'))){footer.before(state);form.addEventListener('input',()=>{state.textContent='Draft auto-save enabled'})}
 let urls=[];const preview=element('div','p14-file-previews');if(file){details.media?.append(preview);const revoke=()=>{urls.forEach(URL.revokeObjectURL);urls=[]};const render=()=>{revoke();preview.replaceChildren();[...file.files].forEach((f,i)=>{const card=element('div','p14-file-preview');if(f.type.startsWith('image/')||f.type.startsWith('video/')){const media=element(f.type.startsWith('image/')?'img':'video');const url=URL.createObjectURL(f);urls.push(url);media.src=url;if(media.tagName==='VIDEO'){media.muted=true;media.preload='metadata';media.playsInline=true} else media.alt=f.name;card.append(media)}card.append(element('small','',f.name));const remove=element('button','small','Remove');remove.type='button';remove.onclick=()=>{const dt=new DataTransfer();[...file.files].filter((_,j)=>j!==i).forEach(f=>dt.items.add(f));file.files=dt.files;render()};card.append(remove);preview.append(card)});if(file.files.length)details.media.open=true};file.addEventListener('change',render);editor.addEventListener('dragover',ev=>{if([...ev.dataTransfer.types].includes('Files'))ev.preventDefault()});editor.addEventListener('drop',ev=>{const dropped=[...ev.dataTransfer.files];if(!dropped.length)return;ev.preventDefault();try{const dt=new DataTransfer();fileSelection([...file.files],dropped).forEach(f=>dt.items.add(f));file.files=dt.files;file.dispatchEvent(new Event('change',{bubbles:true}));toast('Files attached · publish to upload')}catch(err){toast(err.message)}});editor.addEventListener('paste',event=>{const images=[...event.clipboardData.files].filter(f=>f.type.startsWith('image/'));if(!images.length)return;try{event.preventDefault();event.stopImmediatePropagation();const merged=fileSelection([...file.files],images);const dt=new DataTransfer();merged.forEach(f=>dt.items.add(f));file.files=dt.files;render();toast('Image attached · publish to upload')}catch(err){toast(err.message)}},true);form.closest('dialog')?.addEventListener('close',revoke,{once:true});const observe=new MutationObserver(()=>{if(!form.isConnected){revoke();observe.disconnect()}});observe.observe(form.closest('dialog'),{childList:true});}
 return details
}
