"use client"

interface AgeSelectorProps {
  selectedAge: string
  onAgeChange: (age: string) => void
}

const ageOptions = [
  { value: "18-20", label: "18-20" },
  { value: "21-25", label: "21-25" },
  { value: "26+", label: "26+" },
]

export function AgeSelector({ selectedAge, onAgeChange }: AgeSelectorProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {ageOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onAgeChange(option.value)}
            className={`
              px-3 py-2 rounded-full border text-xs font-medium transition-all duration-200
              hover:scale-105 hover:shadow-md
              ${
                selectedAge === option.value
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background hover:bg-accent hover:text-accent-foreground border-border"
              }
            `}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
