const path = require("path");
const HtmlWebpackPlugin = require("html-webpack-plugin");
const CopyWebpackPlugin = require("copy-webpack-plugin");
const Dotenv = require("dotenv-webpack");
const MiniCssExtractPlugin = require("mini-css-extract-plugin"); // Keep this for now, it's a good approach

module.exports = (env, argv) => {
  const isProduction = argv.mode === "production";

  return {
    mode: isProduction ? "production" : "development",
    devtool: isProduction ? "source-map" : "cheap-module-source-map",
    entry: {
      popup: "./src/popup/index.tsx",
      background: "./src/workers/background.ts",
      contentScript: "./src/content-script/index.ts",
    },
    output: {
      path: path.resolve(__dirname, "dist"),
      filename: "[name].js",
      clean: true,
    },
    resolve: {
      extensions: [".ts", ".tsx", ".js", ".jsx"],
      alias: {
        "~": path.resolve(__dirname, "src"),
      },
    },
    module: {
      rules: [
        {
          test: /\.(ts|tsx)$/,
          exclude: /node_modules/,
          use: "ts-loader",
        },
        {
          // RULE 1: SCSS Modules (for files ending in .module.scss)
          test: /\.module\.scss$/, // <--- CHANGED TO .scss
          exclude: /node_modules/,
          use: [
            MiniCssExtractPlugin.loader,
            {
              loader: "css-loader",
              options: {
                modules: {
                  localIdentName: isProduction
                    ? "[hash:base64]"
                    : "[name]__[local]--[hash:base64:5]",
                },
                importLoaders: 2, // <--- CHANGED TO 2: 1 for postcss-loader (if used), 1 for sass-loader
              },
            },
            // 'postcss-loader', // If you use PostCSS, it would go here
            "sass-loader", // <--- ADDED sass-loader LAST (applied first)
          ],
        },
        {
          // RULE 2: Global SCSS (for all other .scss files, NOT ending in .module.scss)
          test: /\.scss$/, // <--- CHANGED TO .scss
          exclude: /\.module\.scss$/, // <--- CHANGED TO .scss
          use: [
            MiniCssExtractPlugin.loader,
            {
              loader: "css-loader",
              options: {
                modules: false,
                importLoaders: 1, // <--- CHANGED TO 1 for sass-loader
              },
            },
            "sass-loader", // <--- ADDED sass-loader LAST (applied first)
          ],
        },
        {
          test: /\.(png|svg|jpg|jpeg|gif|woff|woff2|eot|ttf|otf)$/i,
          type: "asset/resource",
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: "./public/index.html",
        filename: "index.html",
        chunks: ["popup"],
      }),
      new CopyWebpackPlugin({
        patterns: [
          {
            from: "public",
            to: ".",
            globOptions: {
              ignore: ["**/index.html"],
            },
          },
        ],
      }),
      new Dotenv(),
      new MiniCssExtractPlugin({
        filename: "[name].css",
      }),
    ],
    performance: {
      hints: isProduction ? "warning" : false,
    },
  };
};
