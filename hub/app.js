import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, collection, query, where, orderBy, limit, onSnapshot, serverTimestamp, runTransaction, updateDoc, writeBatch } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDxuPt0uQagTAba5HJYXlODr1Pa8fbCSSY",
  authDomain: "automagika-industries.firebaseapp.com",
  projectId: "automagika-industries",
  storageBucket: "automagika-industries.firebasestorage.app",
  messagingSenderId: "409031111941",
  appId: "1:409031111941:web:41f28e04d3de3c9beef36c"
};
const app = initializeApp(firebaseConfig, "magikal-hub");
const auth = getAuth(app);
const db = getFirestore(app);
const google = new GoogleAuthProvider();
google.setCustomParameters({ prompt: "select_account" });

const $ = id => document.getElementById(id);
const state = { user:null, profile:null, unsubs:[], activeChat:null, chatUnsub:null, busy:false };
const clean = value => String(value ?? "").trim();
const handle = value => clean(value).toLowerCase().replace(/^@/,"");
const initials = value => (clean(value).replace(/^@/,"")[0] || "M").toUpperCase();
const escapeHtml = value => clean(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800)}
function avatarHTML(profile){return profile?.photoURL ? '<div class="avatar"><img src="'+escapeHtml(profile.photoURL)+'" alt=""></div>' : '<div class="avatar">'+escapeHtml(initials(profile?.username))+'</div>'}
function stopListeners(){state.unsubs.forEach(fn=>fn());state.unsubs=[];if(state.chatUnsub)state.chatUnsub();state.chatUnsub=null}
function showSignedOut(){ $("welcome").hidden=false;$("onboarding").hidden=true;$("app-shell").hidden=true;$("sign-in").hidden=false;$("sign-out").hidden=true;$("user-chip").hidden=true }
function showProfileSetup(){ $("welcome").hidden=true;$("onboarding").hidden=false;$("app-shell").hidden=true;$("sign-in").hidden=true;$("sign-out").hidden=false }
function showApp(){ $("welcome").hidden=true;$("onboarding").hidden=true;$("app-shell").hidden=false;$("sign-in").hidden=true;$("sign-out").hidden=false;$("user-chip").hidden=false;$("user-chip").textContent="@"+state.profile.username;$("side-name").textContent=state.profile.displayName||state.profile.username;$("side-handle").textContent="@"+state.profile.username;$("side-avatar").innerHTML=state.profile.photoURL?'<img src="'+escapeHtml(state.profile.photoURL)+'" alt="">':escapeHtml(initials(state.profile.username));startAppListeners() }
async function beginGoogle(){if(state.busy)return;state.busy=true;$("sign-in").disabled=true;$("hero-sign-in").disabled=true;try{await signInWithRedirect(auth,google)}catch(e){console.error(e);toast("Google sign-in failed: "+(e.code||"please retry"));state.busy=false;$("sign-in").disabled=false;$("hero-sign-in").disabled=false}}
$("sign-in").addEventListener("click",beginGoogle);$("hero-sign-in").addEventListener("click",beginGoogle);
$("sign-out").addEventListener("click",async()=>{stopListeners();await signOut(auth);state.profile=null;showSignedOut()});

async function loadProfile(user){
 const snap=await getDoc(doc(db,"hubProfiles",user.uid));
 if(!snap.exists())return null;
 return snap.data();
}
$("profile-form").addEventListener("submit",async event=>{
 event.preventDefault();const username=handle($("username").value);const bio=clean($("bio").value);const feedback=$("profile-feedback");
 if(!/^[a-z0-9_]{3,20}$/.test(username)){feedback.textContent="Use 3–20 letters, numbers or underscores.";return}
 if(username==="admin"||username==="moderator"||username==="support"||username==="automagika"){feedback.textContent="That username is reserved.";return}
 feedback.textContent="Checking username…";
 try{
  const user=state.user;const profileRef=doc(db,"hubProfiles",user.uid);const nameRef=doc(db,"hubUsernames",username);
  await runTransaction(db,async tx=>{
   const existing=await tx.get(nameRef);if(existing.exists()&&existing.data().uid!==user.uid)throw new Error("That username is already taken.");
   tx.set(nameRef,{uid:user.uid,username,createdAt:serverTimestamp()});
   tx.set(profileRef,{uid:user.uid,username,usernameLower:username,displayName:user.displayName||username,photoURL:user.photoURL||"",bio,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),status:"active"},{merge:true});
  });
  state.profile=await loadProfile(user);showApp();toast("Welcome to MAGIKAL HUB, @"+username);
 }catch(e){feedback.textContent=e.message||"Could not create profile. Try again."}
});

function startAppListeners(){
 stopListeners();
 const feedQ=query(collection(db,"hubPosts"),where("status","==","visible"),orderBy("createdAt","desc"),limit(40));
 state.unsubs.push(onSnapshot(feedQ,async snap=>{
  const posts=await Promise.all(snap.docs.map(async d=>{const p=d.data();let author=null;try{const a=await getDoc(doc(db,"hubProfiles",p.authorId));author=a.exists()?a.data():null}catch{}return {id:d.id,...p,author}}));
  $("feed-list").innerHTML=posts.length?posts.map(renderPost).join(""):'<div class="empty-state">No posts yet. Start the first conversation.</div>';
  $("feed-list").querySelectorAll("[data-report]").forEach(b=>b.addEventListener("click",()=>reportContent("post",b.dataset.report)));
  $("feed-list").querySelectorAll("[data-block]").forEach(b=>b.addEventListener("click",()=>blockUser(b.dataset.block)));
 },e=>{console.error(e);$("feed-list").innerHTML='<div class="empty-state">Could not load feed. Check Firestore rules.</div>'}));
 loadRequests();loadFriends();loadThreads();
}
function renderPost(p){
 const author=p.author||{username:"deleted-user",displayName:"Hub member"};const date=p.createdAt?.toDate?.().toLocaleString()||"Just now";
 return '<article class="post"><div class="post-head">'+avatarHTML(author)+'<div><span class="post-author">'+escapeHtml(author.displayName||author.username)+'</span><span class="post-handle">@'+escapeHtml(author.username)+'</span><span class="post-time">· '+escapeHtml(date)+'</span></div></div><p class="post-body">'+escapeHtml(p.text)+'</p><div class="post-actions"><button class="text-button" data-report="'+p.id+'">Report post</button>'+(p.authorId!==state.user.uid?'<button class="text-button" data-block="'+p.authorId+'">Block author</button>':'')+'</div></article>';
}
$("post-form").addEventListener("submit",async e=>{e.preventDefault();const text=clean($("post-text").value);if(!text)return;const btn=$("post-form").querySelector("button");btn.disabled=true;try{await addDoc(collection(db,"hubPosts"),{authorId:state.user.uid,text,createdAt:serverTimestamp(),status:"visible"});$("post-text").value="";$("post-feedback").textContent="Published."; }catch(err){console.error(err);$("post-feedback").textContent="Could not publish. Check your connection and rules."}finally{btn.disabled=false}});
$("search-button").addEventListener("click",searchPeople);$("people-search").addEventListener("keydown",e=>{if(e.key==="Enter")searchPeople()});
async function searchPeople(){
 const term=handle($("people-search").value);const out=$("people-results");if(!term){out.innerHTML="<small>Enter a username to search.</small>";return}
 out.innerHTML="<small>Searching…</small>";
 try{const snap=await getDoc(doc(db,"hubUsernames",term));if(!snap.exists()){out.innerHTML="<small>No user found with that exact username.</small>";return}
 const uid=snap.data().uid;if(uid===state.user.uid){out.innerHTML="<small>That's you. Your profile is looking good.</small>";return}
 const p=await getDoc(doc(db,"hubProfiles",uid));if(!p.exists()){out.innerHTML="<small>Profile unavailable.</small>";return}
 const profile=p.data();out.innerHTML=personRow(profile,uid,true);out.querySelector("[data-add]")?.addEventListener("click",()=>sendFriendRequest(uid));
 }catch(e){console.error(e);out.innerHTML="<small>Search unavailable. Check Firestore rules.</small>"}
}
function personRow(p,uid,add){return '<div class="person-row">'+avatarHTML(p)+'<div class="person-info"><b>'+escapeHtml(p.displayName||p.username)+'</b><small>@'+escapeHtml(p.username)+'</small></div>'+(add?'<button class="tiny-button" data-add>ADD FRIEND</button>':'')+'</div>'}
async function sendFriendRequest(to){
 try{const id=state.user.uid+"_"+to;const ref=doc(db,"hubFriendRequests",id);const existing=await getDoc(ref);if(existing.exists()){toast("A request already exists.");return}await setDoc(ref,{from:state.user.uid,to,status:"pending",createdAt:serverTimestamp()});toast("Friend request sent.");}catch(e){console.error(e);toast("Could not send request.")}
}
async function loadRequests(){
 const q=query(collection(db,"hubFriendRequests"),where("to","==",state.user.uid),where("status","==","pending"));
 state.unsubs.push(onSnapshot(q,async snap=>{ $("request-count").hidden=!snap.size;$("request-count").textContent=snap.size;$("requests-list").innerHTML=snap.empty?"<small>No pending requests.</small>":"";for(const d of snap.docs){const r=d.data();const p=await getDoc(doc(db,"hubProfiles",r.from));if(!p.exists())continue;const profile=p.data();const row=document.createElement("div");row.className="request-row";row.innerHTML=personRow(profile,r.from,false)+'<button class="tiny-button">ACCEPT</button>';row.querySelector("button").addEventListener("click",()=>acceptRequest(d.id,r));$("requests-list").append(row)}},e=>console.error(e)));
}
async function acceptRequest(id,r){
 try{const pair=[r.from,r.to].sort();const batch=writeBatch(db);batch.update(doc(db,"hubFriendRequests",id),{status:"accepted",respondedAt:serverTimestamp()});batch.set(doc(db,"hubFriendships",pair.join("_")),{members:pair,createdAt:serverTimestamp()});await batch.commit();toast("You're now connected.");loadFriends();loadThreads()}catch(e){console.error(e);toast("Could not accept request.")}
}
async function loadFriends(){
 const q=query(collection(db,"hubFriendships"),where("members","array-contains",state.user.uid));
 state.unsubs.push(onSnapshot(q,async snap=>{const el=$("friends-list");el.innerHTML=snap.empty?"<small>Your accepted friends will appear here.</small>":"";for(const d of snap.docs){const other=d.data().members.find(x=>x!==state.user.uid);const p=await getDoc(doc(db,"hubProfiles",other));if(!p.exists())continue;const profile=p.data();const row=document.createElement("div");row.className="person-row";row.innerHTML=personRow(profile,other,false)+'<button class="tiny-button">MESSAGE</button>';row.querySelector("button").addEventListener("click",()=>openChat(other,profile));el.append(row)}},e=>console.error(e)));
}
async function loadThreads(){
 const q=query(collection(db,"hubConversations"),where("members","array-contains",state.user.uid),orderBy("updatedAt","desc"),limit(25));
 state.unsubs.push(onSnapshot(q,async snap=>{const el=$("threads-list");el.innerHTML=snap.empty?"<small>Your friend conversations will appear here.</small>":"";for(const d of snap.docs){const other=d.data().members.find(x=>x!==state.user.uid);const p=await getDoc(doc(db,"hubProfiles",other));if(!p.exists())continue;const row=document.createElement("button");row.className="thread-row text-button";row.innerHTML=avatarHTML(p.data())+'<span class="person-info"><b>@'+escapeHtml(p.data().username)+'</b><small>Open conversation</small></span>';row.addEventListener("click",()=>openChat(other,p.data()));el.append(row)}},e=>console.error(e)));
}
async function openChat(other,profile){
 const members=[state.user.uid,other].sort();const id=members.join("_");const ref=doc(db,"hubConversations",id);
 try{const friendship=await getDoc(doc(db,"hubFriendships",id));if(!friendship.exists()){toast("Messaging is available only between friends.");return}const blockA=await getDoc(doc(db,"hubBlocks",state.user.uid+"_"+other));const blockB=await getDoc(doc(db,"hubBlocks",other+"_"+state.user.uid));if(blockA.exists()||blockB.exists()){toast("This conversation is unavailable.");return}
 await setDoc(ref,{members,updatedAt:serverTimestamp()},{merge:true});state.activeChat={id,other,profile};$("chat-view").hidden=false;$("chat-title").textContent="@"+profile.username;$("chat-messages").innerHTML='<div class="empty-state">Loading messages…</div>';
 if(state.chatUnsub)state.chatUnsub();const q=query(collection(db,"hubConversations",id,"messages"),orderBy("createdAt","asc"),limit(100));
 state.chatUnsub=onSnapshot(q,snap=>{$("chat-messages").innerHTML=snap.docs.map(d=>{const m=d.data();return '<div class="bubble '+(m.senderId===state.user.uid?"mine":"")+'">'+escapeHtml(m.text)+'<small>'+escapeHtml(m.createdAt?.toDate?.().toLocaleTimeString()||"")+'</small></div>'}).join("")||'<div class="empty-state">Say hello.</div>';$("chat-messages").scrollTop=$("chat-messages").scrollHeight},e=>{console.error(e);toast("Could not load messages.")});
 }catch(e){console.error(e);toast("Could not open conversation.")}
}
$("back-to-threads").addEventListener("click",()=>{$("chat-view").hidden=true;if(state.chatUnsub)state.chatUnsub();state.chatUnsub=null;state.activeChat=null});
$("message-form").addEventListener("submit",async e=>{e.preventDefault();if(!state.activeChat)return;const text=clean($("message-input").value);if(!text)return;const id=state.activeChat.id;try{const blockA=await getDoc(doc(db,"hubBlocks",state.user.uid+"_"+state.activeChat.other));const blockB=await getDoc(doc(db,"hubBlocks",state.activeChat.other+"_"+state.user.uid));if(blockA.exists()||blockB.exists())throw new Error("Messaging is disabled for this connection.");await addDoc(collection(db,"hubConversations",id,"messages"),{senderId:state.user.uid,text,createdAt:serverTimestamp()});await updateDoc(doc(db,"hubConversations",id),{updatedAt:serverTimestamp(),lastMessageAt:serverTimestamp()});$("message-input").value=""}catch(err){console.error(err);toast(err.message||"Message could not be sent.")}});
async function reportContent(type,id){const reason=prompt("Briefly describe why you're reporting this "+type+".");if(!reason)return;try{await addDoc(collection(db,"hubReports"),{type,targetId:id,reporterId:state.user.uid,reason:clean(reason).slice(0,500),createdAt:serverTimestamp(),status:"open"});toast("Report submitted for review.")}catch(e){console.error(e);toast("Could not submit report.")}}
async function blockUser(uid){if(!confirm("Block this user? They won't be able to message you, and you won't be able to message them."))return;try{await setDoc(doc(db,"hubBlocks",state.user.uid+"_"+uid),{blockerId:state.user.uid,blockedId:uid,createdAt:serverTimestamp()});toast("User blocked.");}catch(e){console.error(e);toast("Could not block user.")}}

onAuthStateChanged(auth,async user=>{
 stopListeners();state.user=user;state.profile=null;
 if(!user){showSignedOut();state.busy=false;return}
 const isGoogle=user.providerData.some(p=>p.providerId==="google.com");
 const isGmail=typeof user.email==="string" && user.email.toLowerCase().endsWith("@gmail.com");
 if(user.isAnonymous||!isGoogle||!isGmail){await signOut(auth);showSignedOut();toast("MAGIKAL HUB requires a Google account with a @gmail.com address.");return}
 try{state.profile=await loadProfile(user);if(state.profile)showApp();else showProfileSetup()}catch(e){console.error(e);showSignedOut();toast("Could not load your Hub profile.")}
});
getRedirectResult(auth).catch(e=>{console.error(e);toast("Google sign-in error: "+(e.code||"try again"))});
