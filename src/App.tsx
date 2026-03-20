/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { format, addDays, parseISO, isValid } from 'date-fns';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Calculator, 
  Calendar, 
  DollarSign, 
  Download, 
  FileText,
  ChevronRight,
  Info,
  Share2,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Constants based on the provided image
const ANNUAL_INTEREST_RATE = 0.5367; // 53.67%
const TERM_WEEKS = 48;
const INSTALLMENT_INTERVAL_DAYS = 28; // 4 weeks
const INSTALLMENTS_COUNT = 12; // 48 / 4
const YEAR_BASIS = 360;

const Logo = ({ size = 24, className = "" }: { size?: number, className?: string }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 100 100" 
    className={className}
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="logo-grad-v" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#4F46E5" />
        <stop offset="100%" stopColor="#06B6D4" />
      </linearGradient>
      <linearGradient id="logo-grad-h" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2563EB" />
        <stop offset="100%" stopColor="#3B82F6" />
      </linearGradient>
    </defs>
    <rect x="22" y="15" width="22" height="70" rx="11" fill="url(#logo-grad-v)" />
    <path 
      d="M38 50L72 16C75 13 81 13 84 16C87 19 87 25 84 28L60 50L84 72C87 75 87 81 84 84C81 87 75 87 72 84L38 50Z" 
      fill="url(#logo-grad-h)" 
      fillOpacity="0.9"
    />
  </svg>
);

interface ScheduleRow {
  date: Date;
  action: string;
  principalDisbursed: number;
  duePrincipal: number;
  dueInterest: number;
  dueFee: number;
  totalDue: number;
}

export default function App() {
  const [loanAmount, setLoanAmount] = useState<string>('');
  const [scheduleDate, setScheduleDate] = useState<string>('');
  const [disbursementDate, setDisbursementDate] = useState<string>('');

  const schedule = useMemo(() => {
    if (!loanAmount || !scheduleDate || !disbursementDate) return null;
    
    const amount = parseFloat(loanAmount);
    const sDate = parseISO(scheduleDate);
    const dDate = parseISO(disbursementDate);
    
    if (isNaN(amount) || !isValid(sDate) || !isValid(dDate)) return null;

    const dailyRate = ANNUAL_INTEREST_RATE / YEAR_BASIS;
    const periodicRate = dailyRate * INSTALLMENT_INTERVAL_DAYS;
    
    const pmt = (amount * periodicRate * Math.pow(1 + periodicRate, INSTALLMENTS_COUNT)) / 
                (Math.pow(1 + periodicRate, INSTALLMENTS_COUNT) - 1);
    
    const roundedPmt = Math.round(pmt);
    
    const rows: ScheduleRow[] = [];
    
    rows.push({
      date: dDate,
      action: 'DISB.',
      principalDisbursed: -amount,
      duePrincipal: 0,
      dueInterest: 0,
      dueFee: 0,
      totalDue: 0
    });

    let currentBalance = amount;
    let totalInterest = 0;
    let totalPrincipal = 0;

    for (let i = 1; i <= INSTALLMENTS_COUNT; i++) {
      const installmentDate = addDays(sDate, i * INSTALLMENT_INTERVAL_DAYS);
      
      let interestDue: number;
      if (i === 1) {
        const diffInDays = Math.max(0, Math.round((installmentDate.getTime() - dDate.getTime()) / (1000 * 60 * 60 * 24)));
        interestDue = currentBalance * dailyRate * diffInDays;
      } else {
        interestDue = currentBalance * periodicRate;
      }

      let principalDue: number;
      let totalDue: number;
      
      if (i < INSTALLMENTS_COUNT) {
        totalDue = roundedPmt;
        principalDue = totalDue - interestDue;
      } else {
        principalDue = currentBalance;
        totalDue = principalDue + interestDue;
      }

      currentBalance -= principalDue;
      totalInterest += interestDue;
      totalPrincipal += principalDue;

      rows.push({
        date: installmentDate,
        action: '',
        principalDisbursed: 0,
        duePrincipal: principalDue,
        dueInterest: interestDue,
        dueFee: 0,
        totalDue: totalDue
      });
    }

    return {
      rows,
      totals: {
        principal: totalPrincipal,
        interest: totalInterest,
        total: totalPrincipal + totalInterest
      }
    };
  }, [loanAmount, scheduleDate, disbursementDate]);

  const [copied, setCopied] = useState(false);

  const handleShare = () => {
    const url = window.location.origin;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleDownloadPDF = () => {
    if (!schedule) return;
    
    const doc = new jsPDF();
    
    // Draw Logo (Simplified version for PDF)
    // Vertical bar
    doc.setFillColor(79, 70, 229); // Indigo/Blue gradient start
    doc.roundedRect(14, 15, 5, 16, 2, 2, 'F');
    
    // K-shape part
    doc.setFillColor(37, 99, 235); // Blue
    doc.triangle(18, 23, 26, 15, 26, 19, 'F'); // Top wing
    doc.triangle(18, 23, 26, 31, 26, 27, 'F'); // Bottom wing
    
    // Company Name
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(15, 23, 42); // #0F172A
    doc.text('KALEEM', 32, 22);
    
    const kaleemWidth = doc.getTextWidth('KALEEM ');
    doc.setTextColor(37, 99, 235); // #2563EB
    doc.text('TECHNOLOGIES', 32 + kaleemWidth, 22);
    
    const techWidth = doc.getTextWidth('TECHNOLOGIES ');
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139); // #64748B
    doc.text('PVT LTD', 32 + kaleemWidth + techWidth, 22);
    
    // Slogan
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139); // #64748B
    doc.text('SHAPING THE FUTURE OF TECH', 32, 27, { charSpace: 1.2 });
    
    // Horizontal Line
    doc.setDrawColor(26, 26, 26);
    doc.setLineWidth(0.5);
    doc.line(14, 35, 196, 35);
    
    // Summary Section
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('LOAN REPAYMENT SCHEDULE', 14, 45);
    
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Generated on: ${format(new Date(), 'dd MMM yyyy HH:mm')}`, 14, 50);
    
    // Summary Grid
    doc.setFillColor(248, 249, 250);
    doc.rect(14, 55, 182, 20, 'F');
    
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Loan Amount:', 20, 63);
    doc.text('Total Interest:', 80, 63);
    doc.text('Total Repayment:', 140, 63);
    
    doc.setFont('helvetica', 'normal');
    doc.text(`PKR ${parseFloat(loanAmount).toLocaleString()}`, 20, 68);
    doc.text(`PKR ${schedule.totals.interest.toLocaleString()}`, 80, 68);
    doc.text(`PKR ${schedule.totals.total.toLocaleString()}`, 140, 68);
    
    const headers = [['DATE', 'PRINCIPAL', 'INTEREST', 'TOTAL DUE']];
    const rows = schedule.rows.map(row => [
      format(row.date, 'dd MMM yyyy').toUpperCase(),
      (row.duePrincipal || row.principalDisbursed || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
      (row.dueInterest || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }),
      (row.totalDue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })
    ]);
    
    autoTable(doc, {
      startY: 80,
      head: headers,
      body: rows,
      theme: 'striped',
      headStyles: { 
        fillColor: [15, 23, 42], 
        textColor: [255, 255, 255],
        fontSize: 8,
        fontStyle: 'bold',
        halign: 'center'
      },
      columnStyles: {
        0: { halign: 'left' },
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right', fontStyle: 'bold' }
      },
      styles: { 
        fontSize: 9, 
        font: 'helvetica',
        cellPadding: 3
      },
      alternateRowStyles: {
        fillColor: [248, 249, 250]
      }
    });
    
    doc.save(`loan_schedule_${loanAmount || 'export'}.pdf`);
  };

  const handleReset = () => {
    setLoanAmount('');
    setScheduleDate('');
    setDisbursementDate('');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans selection:bg-[#1A1A1A] selection:text-white">
      {/* Background Pattern */}
      <div className="fixed inset-0 pointer-events-none opacity-[0.03] no-print" 
           style={{ backgroundImage: 'radial-gradient(#1A1A1A 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

      <div className="relative max-w-4xl mx-auto p-4 md:p-6 lg:p-8 space-y-4">
        
        {/* Header Section */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-3 border-b-2 border-[#1A1A1A] pb-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white flex items-center justify-center rounded-xl shadow-sm border border-[#1A1A1A]/5">
                <Logo size={24} />
              </div>
              <div>
                <h1 className="text-2xl font-display font-bold tracking-tight text-[#0F172A] leading-none">
                  KALEEM <span className="text-blue-600">TECHNOLOGIES</span> <span className="text-[10px] font-sans font-bold text-[#64748B] align-top ml-1">PVT LTD</span>
                </h1>
                <p className="text-[9px] font-sans font-bold text-[#64748B] uppercase tracking-[0.45em] mt-1 opacity-90">
                  Shaping the Future of Tech
                </p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-2 no-print">
            <button 
              onClick={handleReset}
              className="px-3 py-1.5 text-[10px] font-bold border-2 border-[#1A1A1A]/10 rounded-full hover:bg-[#1A1A1A] hover:text-white hover:border-[#1A1A1A] transition-all duration-300 uppercase tracking-wider"
            >
              Reset
            </button>
            <button 
              onClick={handleShare}
              className="flex items-center gap-1.5 px-3 py-1.5 border-2 border-[#1A1A1A]/10 text-[#1A1A1A] rounded-full hover:bg-[#1A1A1A] hover:text-white hover:border-[#1A1A1A] transition-all duration-300 font-bold text-[10px] uppercase tracking-wider"
            >
              {copied ? <Check size={14} className="text-emerald-500" /> : <Share2 size={14} />}
              {copied ? 'Copied' : 'Share'}
            </button>
            <button 
              onClick={handleDownloadPDF}
              disabled={!schedule}
              className="flex items-center gap-1.5 px-3 py-1.5 border-2 border-[#1A1A1A] text-[#1A1A1A] rounded-full hover:bg-[#1A1A1A] hover:text-white transition-all duration-300 disabled:opacity-30 font-bold text-[10px] uppercase tracking-wider"
            >
              <Download size={14} />
              PDF
            </button>
          </div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Controls */}
          <div className="lg:col-span-4 space-y-4 no-print">
            <section className="bg-white p-5 rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-[#1A1A1A]/5 space-y-5">
              <div className="space-y-0.5">
                <h2 className="text-base font-bold tracking-tight">Loan Parameters</h2>
                <p className="text-[9px] text-[#1A1A1A]/50">Configure the loan details below</p>
              </div>

              <div className="space-y-3">
                <div className="space-y-1 group">
                  <label className="text-[8px] font-bold uppercase tracking-widest text-[#1A1A1A]/40 group-focus-within:text-[#1A1A1A] transition-colors">
                    Loan Amount (PKR)
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1A1A1A]/20" size={14} />
                    <input 
                      type="number" 
                      placeholder="0.00"
                      value={loanAmount}
                      onChange={(e) => setLoanAmount(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-[#F8F9FA] border-2 border-transparent rounded-lg focus:bg-white focus:border-[#1A1A1A] transition-all font-mono text-base font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <div className="space-y-1 group">
                    <label className="text-[8px] font-bold uppercase tracking-widest text-[#1A1A1A]/40 group-focus-within:text-[#1A1A1A] transition-colors">
                      Schedule Date
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1A1A1A]/20" size={14} />
                      <input 
                        type="date" 
                        value={scheduleDate}
                        onChange={(e) => setScheduleDate(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-[#F8F9FA] border-2 border-transparent rounded-lg focus:bg-white focus:border-[#1A1A1A] transition-all font-mono text-xs font-semibold"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 group">
                    <label className="text-[8px] font-bold uppercase tracking-widest text-[#1A1A1A]/40 group-focus-within:text-[#1A1A1A] transition-colors">
                      Disbursement Date
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-[#1A1A1A]/20" size={14} />
                      <input 
                        type="date" 
                        value={disbursementDate}
                        onChange={(e) => setDisbursementDate(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 bg-[#F8F9FA] border-2 border-transparent rounded-lg focus:bg-white focus:border-[#1A1A1A] transition-all font-mono text-xs font-semibold"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#1A1A1A]/5 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-medium text-[#1A1A1A]/40 uppercase tracking-wider">Interest Rate</span>
                  <span className="text-[10px] font-bold font-mono">{(ANNUAL_INTEREST_RATE * 100).toFixed(2)}%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs font-medium text-[#1A1A1A]/40 uppercase tracking-wider">Term Duration</span>
                  <span className="text-sm font-bold font-mono">{TERM_WEEKS} Weeks</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs font-medium text-[#1A1A1A]/40 uppercase tracking-wider">Year Basis</span>
                  <span className="text-sm font-bold font-mono">{YEAR_BASIS} Days</span>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: Schedule & Summary */}
          <div className="lg:col-span-8 space-y-8">
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-[#1A1A1A]/5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#1A1A1A]/40 mb-2">Principal</p>
                <p className="text-2xl font-bold font-mono tracking-tighter">
                  {schedule ? `PKR ${schedule.totals.principal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                </p>
              </div>
              <div className="bg-white p-6 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-[#1A1A1A]/5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#1A1A1A]/40 mb-2">Total Interest</p>
                <p className="text-2xl font-bold font-mono tracking-tighter text-emerald-600">
                  {schedule ? `PKR ${schedule.totals.interest.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                </p>
              </div>
              <div className="bg-[#1A1A1A] p-6 rounded-3xl shadow-xl">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2">Total Repayment</p>
                <p className="text-2xl font-bold font-mono tracking-tighter text-white">
                  {schedule ? `PKR ${schedule.totals.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                </p>
              </div>
            </div>

            {/* Schedule Table */}
            <AnimatePresence mode="wait">
              {schedule ? (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-[#1A1A1A]/5 overflow-hidden"
                >
                  <div className="p-6 border-b border-[#1A1A1A]/5 flex justify-between items-center">
                    <h3 className="font-bold tracking-tight">Repayment Schedule</h3>
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#1A1A1A]/40">Live Calculation</span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F8F9FA] text-[#1A1A1A]/40">
                          <th className="px-3 py-2 text-[7px] font-bold uppercase tracking-[0.2em]">Date</th>
                          <th className="px-3 py-2 text-[7px] font-bold uppercase tracking-[0.2em] text-right">Principal</th>
                          <th className="px-3 py-2 text-[7px] font-bold uppercase tracking-[0.2em] text-right">Interest</th>
                          <th className="px-3 py-2 text-[7px] font-bold uppercase tracking-[0.2em] text-right">Total Due</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono text-[11px]">
                        {schedule.rows.map((row, idx) => (
                          <tr key={idx} className={`group border-b border-[#1A1A1A]/5 hover:bg-[#F8F9FA] transition-colors ${idx === 0 ? 'bg-blue-50/30' : ''}`}>
                            <td className="px-3 py-2 font-sans font-semibold text-[#1A1A1A]">
                              {format(row.date, 'dd MMM yyyy').toUpperCase()}
                              {row.action && <span className="ml-1.5 text-[8px] font-bold text-blue-600 uppercase tracking-tighter">{row.action}</span>}
                            </td>
                            <td className="px-3 py-2 text-right font-medium">
                              {row.duePrincipal !== 0 ? row.duePrincipal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (row.principalDisbursed !== 0 ? row.principalDisbursed.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—')}
                            </td>
                            <td className="px-3 py-2 text-right text-[#1A1A1A]/60">
                              {row.dueInterest !== 0 ? row.dueInterest.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-[#1A1A1A]">
                              {row.totalDue !== 0 ? row.totalDue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-[#1A1A1A] text-white">
                        <tr>
                          <td className="px-3 py-2 text-[8px] font-bold uppercase tracking-widest">Totals</td>
                          <td className="px-3 py-2 text-right font-mono font-bold">
                            {schedule.totals.principal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold">
                            {schedule.totals.interest.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold">
                            {schedule.totals.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </motion.div>
              ) : (
                <div className="h-96 flex flex-col items-center justify-center border-2 border-dashed border-[#1A1A1A]/10 rounded-[32px] bg-white/50 space-y-6">
                  <div className="w-24 h-24 bg-white flex items-center justify-center rounded-3xl shadow-lg border border-[#1A1A1A]/5">
                    <Logo size={64} />
                  </div>
                  <div className="text-center">
                    <p className="text-[#1A1A1A] font-bold text-lg">Awaiting Parameters</p>
                    <p className="text-xs text-[#1A1A1A]/40 uppercase tracking-widest font-bold">Enter loan details to generate the schedule</p>
                  </div>
                </div>
              )}
            </AnimatePresence>
          </div>
        </main>

        {/* Footer */}
        <footer className="mt-12 py-8 border-t border-[#1A1A1A]/5 text-center space-y-6 no-print">
          <div className="flex flex-col items-center gap-3">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#1A1A1A]/30">
              Access & Share this App
            </p>
            <div className="flex items-center gap-3 p-2 bg-white rounded-xl border border-[#1A1A1A]/5 shadow-sm">
              <code className="text-[11px] font-mono text-blue-600 font-bold px-3">
                {window.location.origin}
              </code>
              <button 
                onClick={handleShare}
                className="p-2 hover:bg-[#F8F9FA] rounded-lg transition-colors text-[#1A1A1A]/40 hover:text-[#1A1A1A]"
                title="Copy Link"
              >
                {copied ? <Check size={16} className="text-emerald-500" /> : <Share2 size={16} />}
              </button>
            </div>
          </div>
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-4">
            <p className="text-[9px] font-bold text-[#1A1A1A]/30 uppercase tracking-[0.3em]">
              © 2026 KALEEM TECHNOLOGIES PVT LTD · OFFICIAL REPAYMENT SCHEDULE
            </p>
            <div className="flex gap-4 text-[9px] font-bold text-[#1A1A1A]/30 uppercase tracking-widest">
              <span className="hover:text-[#1A1A1A] cursor-pointer transition-colors">Terms</span>
              <span className="hover:text-[#1A1A1A] cursor-pointer transition-colors">Privacy</span>
              <span className="hover:text-[#1A1A1A] cursor-pointer transition-colors">Support</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
