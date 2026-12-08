import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Camera, Info, List, MoreHorizontal, Pencil, Plus, Search, Share2, Trash2, X } from 'lucide-react';

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        app: "app-button",
        tool: "tool-button",
        nav: "nav-button",
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        touch: "min-h-11 px-4 py-2",
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    const textOf=(node:React.ReactNode):string=>{if(typeof node==='string'||typeof node==='number')return String(node);if(Array.isArray(node))return node.map(textOf).join(' ');if(React.isValidElement<{children?:React.ReactNode}>(node))return textOf(node.props.children);return '';};
    const label=textOf(props.children).replace(/\s+/g,' ').trim();
    const navigation=/^(←\s*)?(voltar|cancelar|fechar|concluído|concluir ajuste|anterior|próxima|configurar depois|agora não)\b/i.test(label);
    const common=/^(adicionar|editar|apagar|excluir|remover|tirar última|compartilhar|buscar|câmera|mais opções|mais ferramentas|ver todos|ver menos|nova|mais)$/i.test(label)||/^(adicionar|editar|apagar|excluir|compartilhar)\s/i.test(label);
    const keepText=String(className??'').includes('keep-text');
    const iconOnly=!asChild&&!keepText&&(navigation||common);
    const Icon=/voltar/i.test(label)?ArrowLeft:/anterior/i.test(label)?ChevronLeft:/próxima/i.test(label)?ChevronRight:/conclu/i.test(label)?Check:/cancelar|fechar|agora não|configurar depois/i.test(label)?X:/editar/i.test(label)?Pencil:/apagar|excluir|remover|tirar última/i.test(label)?Trash2:/compartilhar/i.test(label)?Share2:/buscar/i.test(label)?Search:/câmera/i.test(label)?Camera:/ver todos|ver menos/i.test(label)?List:/mais/i.test(label)?MoreHorizontal:Plus;
    let content=props.children;
    if(iconOnly)content=<Icon/>;
    else if(!asChild&&variant==='app'&&label.split(' ').length>2&&label.length>24){const short=/^lançar/i.test(label)?'Lançar':/^registrar/i.test(label)?'Registrar':/^iniciar treino vazio/i.test(label)?'Iniciar treino':/^salvar|^usar|^guardar|^confirmar|^atualizar/i.test(label)?'Salvar':/^lig(ar|ue)|^ativar/i.test(label)?'Ligar IA':/^começar|^treino de hoje/i.test(label)?'Iniciar':/^criar/i.test(label)?'Criar':/^calcular/i.test(label)?'Calcular':label;content=short;}
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }),iconOnly&&'symbol-button')} ref={ref} {...props} aria-label={props['aria-label']??(iconOnly||content!==props.children?label:undefined)} title={props.title??(iconOnly?label:undefined)}>{content}</Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
