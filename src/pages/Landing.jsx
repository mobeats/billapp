import React from 'react';
import { Link } from 'react-router-dom';
import Logo from '@/components/Logo';
import { useLanguage } from '@/lib/LanguageContext';

const STYLES = `
.landing-page{width:100%;min-height:100vh;box-sizing:border-box;position:relative;background:#fff;color:#171a21;overflow:hidden}
.landing-page:before{content:"";position:absolute;z-index:0;right:-155px;top:-190px;width:700px;height:700px;border-radius:50%;background:radial-gradient(circle,rgba(88,80,236,.18) 0%,rgba(88,80,236,.08) 43%,rgba(245,245,255,0) 72%);pointer-events:none}
.landing-topbar{height:84px;display:flex;align-items:center;padding:0 76px;position:relative;z-index:1;border-bottom:1px solid rgba(88,80,236,.08);animation:landing-arrive .7s cubic-bezier(.2,.8,.2,1) both}
.landing-hero{position:relative;z-index:1;padding:78px 58px 0;display:grid;grid-template-columns:1fr 1fr;gap:34px;align-items:center;text-align:left}
.landing-hero-copy{display:flex;flex-direction:column;align-items:flex-start}
.landing-device-photo{width:100%;border:1px solid #e7e6f5;border-radius:28px;overflow:hidden;background:#f5f4ff;box-shadow:0 24px 60px rgba(56,52,131,.16);animation:landing-arrive .8s cubic-bezier(.2,.8,.2,1) .12s both}
.landing-device-photo img{display:block;width:100%;height:auto;object-fit:cover}
.landing-eyebrow{display:inline-flex;align-items:center;gap:9px;background:#f0efff;border:1px solid #e4e2ff;border-radius:999px;padding:10px 17px;color:#5850ec;font-size:12px;font-weight:750;letter-spacing:1.1px}
.landing-eyebrow:before{content:"";width:7px;height:7px;border-radius:50%;background:#8580f5;box-shadow:0 0 0 4px rgba(88,80,236,.1)}
.landing-h1{font-size:46px;line-height:1.1;letter-spacing:-2.2px;font-weight:800;margin:26px 0 0;max-width:730px}
.landing-headline-line{display:block}
.landing-headline-line:last-child{color:#5850ec}
.landing-copy{font-size:18px;line-height:1.7;color:#626579;font-weight:450;letter-spacing:-.15px;max-width:520px;margin:23px 0 0}
.landing-cta{margin-top:30px;display:inline-flex;justify-content:center;align-items:center;background:#5850ec;color:white;text-decoration:none;border-radius:16px;padding:16px 30px;font-size:16px;font-weight:700;box-shadow:0 10px 22px rgba(88,80,236,.22);transition:background .2s,box-shadow .2s,transform .2s;cursor:pointer}
.landing-cta:hover{background:#4941d8;box-shadow:0 13px 26px rgba(88,80,236,.29)}
.landing-cta:active{transform:translateY(1px)}
.landing-cta:focus-visible{outline:3px solid #aaa6ff;outline-offset:4px}
.landing-feature-card{position:relative;z-index:1;box-sizing:border-box;max-width:690px;width:100%;min-height:405px;margin:78px auto 0;padding:35px 40px 36px;background:rgba(255,255,255,.88);border:1px solid rgba(222,221,250,.95);border-radius:30px;box-shadow:0 25px 70px rgba(56,52,131,.13),0 5px 16px rgba(56,52,131,.06);backdrop-filter:blur(14px);animation:landing-float 5.2s ease-in-out infinite}
.landing-card-title{font-size:23px;line-height:1.3;font-weight:750;letter-spacing:-.65px;color:#222338}
.landing-card-title span{color:#5850ec}
.landing-mock-top{display:flex;align-items:center;justify-content:space-between;margin-top:28px;padding-bottom:19px;border-bottom:1px solid #efeff8}
.landing-dots{display:flex;gap:6px}
.landing-dots i{width:8px;height:8px;border-radius:50%;background:#c7c5f4}
.landing-dots i:first-child{background:#8b86f0}
.landing-mock-mark{width:80px;height:10px;border-radius:8px;background:#eeedfb}
.landing-mock-body{display:grid;grid-template-columns:1fr 170px;gap:26px;padding-top:25px}
.landing-paper-lines{display:flex;flex-direction:column;gap:12px}
.landing-line{height:9px;border-radius:10px;background:#f0f0f8}
.landing-line.wide{width:92%}
.landing-line.mid{width:67%}
.landing-line.short{width:43%}
.landing-line.indigo{width:53%;height:13px;background:#e1dfff}
.landing-summary{display:flex;flex-direction:column;gap:13px;padding:16px;background:#f7f7ff;border:1px solid #ededff;border-radius:17px}
.landing-summary .landing-line{height:8px}
.landing-summary .landing-line.indigo{height:12px}
.landing-billbar{height:72px;margin-top:24px;background:linear-gradient(90deg,#f5f4ff,#fafaff);border:1px solid #efeeff;border-radius:17px;display:flex;align-items:center;padding:0 19px;gap:13px}
.landing-billicon{width:34px;height:34px;border-radius:12px;background:#e7e5ff;display:grid;place-items:center}
.landing-billicon:after{content:"";width:12px;height:15px;border:2px solid #7771eb;border-radius:3px;box-sizing:border-box}
.landing-billbar .landing-line{width:110px}
.landing-billbar .landing-line:last-child{margin-left:auto;width:76px;background:#dedcff}
.landing-pills{position:relative;z-index:1;display:flex;justify-content:center;gap:18px;margin:49px auto 0}
.landing-pill{height:13px;width:176px;border-radius:999px;background:#f2f1ff;border:1px solid #e9e8ff;box-shadow:0 6px 16px rgba(69,63,161,.05)}
.landing-pill:nth-child(2){width:155px;background:#f7f6ff}
.landing-pill:nth-child(3){width:135px;background:#efeeff}
.landing-lower{position:relative;z-index:1;width:100%;height:320px;margin-top:125px;background:linear-gradient(180deg,rgba(248,248,255,.05),#f8f8ff 18%,#f8f8ff);border-top:1px solid #f0effb}
.landing-lower:before{content:"";position:absolute;left:0;right:0;top:-20px;height:38px;background:radial-gradient(ellipse at 50% 0%,rgba(88,80,236,.06),transparent 70%)}
@keyframes landing-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-9px)}}
@keyframes landing-arrive{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
@media (max-width:1024px){
  .landing-topbar{padding:0 24px}
  .landing-hero{grid-template-columns:1fr;padding:48px 24px 0;gap:36px}
  .landing-device-photo{display:none}
  .landing-h1{font-size:32px;letter-spacing:-1.4px}
  .landing-copy{font-size:16px}
  .landing-feature-card{padding:26px 22px;margin:56px 16px 0}
  .landing-mock-body{grid-template-columns:1fr}
  .landing-pills{flex-wrap:wrap;gap:12px;padding:0 16px}
}
@media (prefers-reduced-motion:reduce){
  .landing-topbar,.landing-device-photo,.landing-feature-card{animation:none}
}
`;

export default function Landing() {
  const { t } = useLanguage();
  const tr = t();
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <div className="landing-page">
        <header className="landing-topbar">
          <Logo size="xl" to="/" />
        </header>

        <main>
          <section className="landing-hero">
            <div className="landing-hero-copy">
              <span className="landing-eyebrow">{tr.landing.eyebrow}</span>
              <h1 className="landing-h1">
                <span className="landing-headline-line">{tr.landing.headline1}</span>
                <span className="landing-headline-line">{tr.landing.headline2}</span>
              </h1>
              <p className="landing-copy">
                {tr.landing.copy}
              </p>
              <Link to="/login?returnTo=/dashboard" className="landing-cta">{tr.landing.cta}</Link>
            </div>

            <section className="landing-device-photo">
              <img
                src="https://media.base44.com/images/public/6abfd128be8ce1aae41c5a32/96a634657_generated_e117a71a.jpg"
                alt="Online-Rechnung am Computer, Tablet und Smartphone" />
              
            </section>
          </section>

          


























          

          <div className="landing-pills">
            <span className="landing-pill"></span>
            <span className="landing-pill"></span>
            <span className="landing-pill"></span>
          </div>
        </main>

        <div className="landing-lower"></div>
      </div>
    </>);

}