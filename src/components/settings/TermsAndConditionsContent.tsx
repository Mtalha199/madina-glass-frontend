"use client";
import { useState } from "react";
import Button from "../ui/button/Button";
import RichTextEditor from "../form/RichTextEditor";
import { EyeIcon, PencilIcon, ChevronLeftIcon } from "@/icons";

const defaultTermsContent = `<h1>Terms & Conditions</h1>
<p>Madina Glass &amp; Chawla Aluminium, Phalia Road, Near Total Petrol Pump, Mandi Bahauddin.</p>

<h2>1. Quotations</h2>
<p>Every quotation is worked out from the sizes given. If the sizes change after measuring, the price changes with them. Rates for glass and aluminium can change with the market, so please confirm your quotation before work starts.</p>

<h2>2. Sizes</h2>
<p>Where you give us the sizes yourself, please check them carefully. Work cut to the sizes you gave cannot be returned.</p>

<h2>3. Payment</h2>
<p>Payment terms, including any advance, are written on your quotation. Your invoice shows the total, what you have paid and the balance.</p>

<h2>4. Fitting</h2>
<p>Our team fits the work at your site on the agreed day. Please make sure the openings are ready and the site can be reached.</p>

<h2>5. Glass</h2>
<p>Glass is fragile. Once it is fitted and checked with you, please take care with it.</p>

<h2>6. Contact</h2>
<p>For any question, call or WhatsApp 0324-0744007.</p>`;

export default function TermsAndConditionsContent() {
  const [isEditMode, setIsEditMode] = useState(false);
  const [content, setContent] = useState(defaultTermsContent);
  const [version, setVersion] = useState(2);
  const [lastUpdated, setLastUpdated] = useState("1/12/2026");

  const handleSave = () => {
    // Here you would typically save to an API
    setVersion((prev) => prev + 1);
    setLastUpdated(new Date().toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric" }));
    setIsEditMode(false);
  };

  const handleCancel = () => {
    setIsEditMode(false);
    // Optionally reset to saved content
  };

  return (
    <div className="grid grid-cols-12 gap-4 md:gap-6">
      <div className="col-span-12">
        {/* Back to Settings Link */}
        <div className="mb-6">
          <a
            href="/admin/profile/settings"
            className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300 transition-colors"
          >
            <ChevronLeftIcon className="w-4 h-4" />
            Back to Settings
          </a>
        </div>

        {/* Header Section */}
        <div className="mb-6">
          <div className="flex items-start gap-4 mb-4">
            <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-blue-light-100 dark:bg-blue-light-900/20">
              <svg
                className="w-6 h-6 text-blue-light-600 dark:text-blue-light-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-800 dark:text-white/90 mb-2">
                Terms and Conditions
              </h1>
              <nav>
                <ol className="flex items-center gap-1.5">
                  <li>
                    <a
                      href="/admin/profile/settings"
                      className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
                    >
                      Settings
                      <svg
                        className="stroke-current"
                        width="17"
                        height="16"
                        viewBox="0 0 17 16"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <path
                          d="M6.0765 12.667L10.2432 8.50033L6.0765 4.33366"
                          stroke=""
                          strokeWidth="1.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </a>
                  </li>
                  <li>
                    <span className="text-sm text-gray-800 dark:text-white/90">
                      Terms and Conditions
                    </span>
                  </li>
                </ol>
              </nav>
            </div>
          </div>
        </div>

        {/* Edit Terms and Conditions Card */}
        <div className="p-5 border border-gray-200 rounded-2xl dark:border-gray-800 lg:p-6 bg-white dark:bg-white/3">
          <div className="flex items-center justify-between mb-6">
            <h4 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              Edit Terms and Conditions
            </h4>
          </div>

          {/* Preview/Edit Toggle Buttons */}
          <div className="flex items-center gap-3 mb-6">
            <Button
              size="sm"
              variant={!isEditMode ? "primary" : "outline"}
              startIcon={<EyeIcon className="w-5 h-5" />}
              onClick={() => setIsEditMode(false)}
            >
              Preview
            </Button>
            <Button
              size="sm"
              variant={isEditMode ? "primary" : "outline"}
              startIcon={<PencilIcon className="w-5 h-5" />}
              onClick={() => setIsEditMode(true)}
            >
              Edit
            </Button>
          </div>

          {/* Content Area */}
          {isEditMode ? (
            <div>
              <RichTextEditor
                value={content}
                onChange={setContent}
                placeholder="Enter terms and conditions content..."
                minHeight="400px"
                maxHeight="800px"
              />
              <div className="flex items-center gap-3 mt-6">
                <Button size="sm" variant="outline" onClick={handleCancel}>
                  Cancel
                </Button>
                <Button size="sm" onClick={handleSave}>
                  Save Changes
                </Button>
              </div>
            </div>
          ) : (
            <>
              <style dangerouslySetInnerHTML={{
                __html: `
                  .terms-and-conditions-content {
                    color: #475467;
                    line-height: 1.6;
                    word-wrap: break-word;
                    overflow-wrap: break-word;
                  }
                  .terms-and-conditions-content h1 {
                    font-size: 2rem;
                    font-weight: 700;
                    color: #1d2939;
                    margin-top: 0;
                    margin-bottom: 1.5rem;
                    line-height: 1.2;
                  }
                  .terms-and-conditions-content h2 {
                    font-size: 1.5rem;
                    font-weight: 600;
                    color: #1d2939;
                    margin-top: 2rem;
                    margin-bottom: 1rem;
                    line-height: 1.3;
                  }
                  .terms-and-conditions-content p {
                    margin-bottom: 1rem;
                    color: #475467;
                    line-height: 1.6;
                  }
                  .terms-and-conditions-content ul,
                  .terms-and-conditions-content ol {
                    margin-top: 0.5rem;
                    margin-bottom: 1rem;
                    padding-left: 1.5rem;
                    color: #475467;
                  }
                  .terms-and-conditions-content li {
                    margin-bottom: 0.5rem;
                    color: #475467;
                    line-height: 1.6;
                  }
                  .terms-and-conditions-content strong,
                  .terms-and-conditions-content b {
                    font-weight: 600;
                    color: #1d2939;
                  }
                  .terms-and-conditions-content em,
                  .terms-and-conditions-content i {
                    font-style: italic;
                  }
                  .terms-and-conditions-content u {
                    text-decoration: underline;
                  }
                  .terms-and-conditions-content a {
                    color: #0ba5ec;
                    text-decoration: underline;
                  }
                  .terms-and-conditions-content a:hover {
                    color: #0086c9;
                  }
                  .dark .terms-and-conditions-content {
                    color: #98a2b3;
                  }
                  .dark .terms-and-conditions-content h1,
                  .dark .terms-and-conditions-content h2,
                  .dark .terms-and-conditions-content strong,
                  .dark .terms-and-conditions-content b {
                    color: rgba(255, 255, 255, 0.9);
                  }
                  .dark .terms-and-conditions-content p,
                  .dark .terms-and-conditions-content ul,
                  .dark .terms-and-conditions-content ol,
                  .dark .terms-and-conditions-content li {
                    color: #98a2b3;
                  }
                  .dark .terms-and-conditions-content a {
                    color: #36bffa;
                  }
                  .dark .terms-and-conditions-content a:hover {
                    color: #7cd4fd;
                  }
                `
              }} />
              <div
                style={{
                  minHeight: "400px",
                  padding: "1.5rem",
                  wordWrap: "break-word",
                  overflowWrap: "break-word",
                  wordBreak: "break-word",
                }}
              >
                <div
                  className="terms-and-conditions-content"
                  dangerouslySetInnerHTML={{ __html: content }}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

