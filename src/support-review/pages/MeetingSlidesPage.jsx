import React from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useDashboard } from '../context/DashboardContext';

export default function MeetingSlidesPage() {
  const {
    meetingSlides,
    updateMeetingSlide,
    addMeetingSlide,
    removeMeetingSlide,
    resetMeetingSlides,
  } = useDashboard();

  const handleReset = () => {
    if (window.confirm('Restore the original text for slides 9–11? Custom slides will be removed.')) {
      resetMeetingSlides();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Additional Slides</h2>
          <p className="mt-1 text-sm text-slate-600">
            Edit the meeting update slides. Changes save automatically in this browser and are included
            after the six report slides in the PPT.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="w-4 h-4" />
            Restore defaults
          </button>
          <button
            type="button"
            onClick={addMeetingSlide}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#006B81] text-white text-xs sm:text-sm font-semibold hover:bg-[#005567]"
          >
            <Plus className="w-4 h-4" />
            Add slide
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        Slide titles and text are editable. Use blank lines to separate paragraphs; added slides are
        included in the exported PPT in the order shown here.
      </div>

      {meetingSlides.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900">No Meeting Slides</h3>
          <p className="mt-1 text-sm text-slate-500">Add a slide or restore the original slides 9–11.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {meetingSlides.map((slide, index) => (
            <section
              key={slide.id}
              className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-800">Slide {index + 9}</h3>
                <button
                  type="button"
                  onClick={() => removeMeetingSlide(slide.id)}
                  aria-label={`Remove slide ${index + 9}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>

              <div>
                <label
                  htmlFor={`meeting-slide-title-${slide.id}`}
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Slide title
                </label>
                <input
                  id={`meeting-slide-title-${slide.id}`}
                  type="text"
                  value={slide.title}
                  onChange={(event) => updateMeetingSlide(slide.id, { title: event.target.value })}
                  placeholder="Enter slide title"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#006B81] focus:outline-none focus:ring-2 focus:ring-[#006B81]/20"
                />
              </div>

              <div>
                <label
                  htmlFor={`meeting-slide-content-${slide.id}`}
                  className="mb-1.5 block text-xs font-semibold text-slate-600"
                >
                  Slide content
                </label>
                <textarea
                  id={`meeting-slide-content-${slide.id}`}
                  value={slide.content}
                  onChange={(event) => updateMeetingSlide(slide.id, { content: event.target.value })}
                  placeholder="Enter the slide text. Separate paragraphs with a blank line."
                  rows={7}
                  className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm leading-6 text-slate-900 focus:border-[#006B81] focus:outline-none focus:ring-2 focus:ring-[#006B81]/20"
                />
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
